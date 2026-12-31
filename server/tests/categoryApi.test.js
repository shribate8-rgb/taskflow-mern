jest.mock("../models/Category", () => {
  const categories = [];
  let nextId = 1;

  return {
    create: jest.fn(async ({ name }) => {
      if (categories.some((category) => category.name === name)) {
        const error = new Error("Duplicate category name");
        error.code = 11000;
        throw error;
      }

      const category = {
        _id: String(nextId++).padStart(24, "0"),
        name,
      };
      categories.push(category);
      return category;
    }),
    find: jest.fn(() => ({
      sort: jest.fn(async () =>
        [...categories].sort((first, second) =>
          first.name.localeCompare(second.name)
        )
      ),
    })),
    findById: jest.fn(
      async (id) => categories.find((category) => category._id === id) || null
    ),
    findByIdAndUpdate: jest.fn(async (id, updates) => {
      if (
        categories.some(
          (category) => category._id !== id && category.name === updates.name
        )
      ) {
        const error = new Error("Duplicate category name");
        error.code = 11000;
        throw error;
      }

      const category = categories.find((item) => item._id === id);
      if (!category) return null;
      Object.assign(category, updates);
      return category;
    }),
    findByIdAndDelete: jest.fn(async (id) => {
      const index = categories.findIndex((item) => item._id === id);
      if (index === -1) return null;
      return categories.splice(index, 1)[0];
    }),
    reset: () => {
      categories.length = 0;
      nextId = 1;
    },
  };
});

jest.mock("../models/Task", () => ({
  updateMany: jest.fn(async () => ({ modifiedCount: 0 })),
}));

const request = require("supertest");
const Category = require("../models/Category");
const Task = require("../models/Task");
const app = require("../server");

beforeEach(() => {
  Category.reset();
  jest.clearAllMocks();
});

describe("Category API", () => {
  test("creates a trimmed category and lists it", async () => {
    const created = await request(app)
      .post("/api/categories")
      .send({ name: "  Planning  " });

    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe("Planning");

    const listed = await request(app).get("/api/categories");

    expect(listed.status).toBe(200);
    expect(listed.body.count).toBe(1);
    expect(listed.body.data[0].name).toBe("Planning");
  });

  test.each([{}, { name: "" }, { name: "   " }, { name: 12 }])(
    "rejects an invalid category name: %j",
    async (body) => {
      const response = await request(app).post("/api/categories").send(body);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Category name is required");
      expect(Category.create).not.toHaveBeenCalled();
    }
  );

  test("accepts a 50-character name and rejects longer names", async () => {
    const accepted = await request(app)
      .post("/api/categories")
      .send({ name: "a".repeat(50) });
    const rejected = await request(app)
      .post("/api/categories")
      .send({ name: "a".repeat(51) });

    expect(accepted.status).toBe(201);
    expect(rejected.status).toBe(400);
    expect(rejected.body.message).toBe(
      "Category name cannot exceed 50 characters"
    );
  });

  test("rejects duplicate category names", async () => {
    await request(app).post("/api/categories").send({ name: "Planning" });

    const response = await request(app)
      .post("/api/categories")
      .send({ name: "Planning" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A category with this name already exists"
    );
  });

  test("updates a category and rejects a duplicate update", async () => {
    const first = await request(app)
      .post("/api/categories")
      .send({ name: "Planning" });
    const second = await request(app)
      .post("/api/categories")
      .send({ name: "Review" });

    const updated = await request(app)
      .put(`/api/categories/${first.body.data._id}`)
      .send({ name: "  Roadmap  " });
    const duplicate = await request(app)
      .put(`/api/categories/${second.body.data._id}`)
      .send({ name: "Roadmap" });

    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Roadmap");
    expect(duplicate.status).toBe(409);
  });

  test("deletes a category", async () => {
    const created = await request(app)
      .post("/api/categories")
      .send({ name: "Temporary" });

    const deleted = await request(app).delete(
      `/api/categories/${created.body.data._id}`
    );
    const listed = await request(app).get("/api/categories");

    expect(deleted.status).toBe(200);
    expect(listed.body.count).toBe(0);
    expect(Task.updateMany).toHaveBeenCalledWith(
      { category: created.body.data._id },
      { $unset: { category: 1 } }
    );
  });

  test.each(["not-an-id", "123"])(
    "rejects malformed category IDs: %s",
    async (id) => {
      const updated = await request(app)
        .put(`/api/categories/${id}`)
        .send({ name: "Renamed" });
      const deleted = await request(app).delete(`/api/categories/${id}`);

      expect(updated.status).toBe(400);
      expect(deleted.status).toBe(400);
      expect(Category.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(Category.findByIdAndDelete).not.toHaveBeenCalled();
    }
  );

  test("returns not found for missing valid category IDs", async () => {
    const id = "000000000000000000000099";
    const updated = await request(app)
      .put(`/api/categories/${id}`)
      .send({ name: "Missing" });
    const deleted = await request(app).delete(`/api/categories/${id}`);

    expect(updated.status).toBe(404);
    expect(deleted.status).toBe(404);
  });
});

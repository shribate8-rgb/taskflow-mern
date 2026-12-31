jest.mock("../models/Project", () => {
  const projects = [];
  let nextId = 200;

  return {
    create: jest.fn(async ({ name }) => {
      if (projects.some((project) => project.name === name)) {
        const error = new Error("Duplicate project name");
        error.code = 11000;
        throw error;
      }

      const project = {
        _id: String(nextId++).padStart(24, "0"),
        name,
      };
      projects.push(project);
      return project;
    }),
    find: jest.fn(() => ({
      sort: jest.fn(async () =>
        [...projects].sort((first, second) =>
          first.name.localeCompare(second.name)
        )
      ),
    })),
    findById: jest.fn(
      async (id) => projects.find((project) => project._id === id) || null
    ),
    findByIdAndUpdate: jest.fn(async (id, updates) => {
      if (
        projects.some(
          (project) => project._id !== id && project.name === updates.name
        )
      ) {
        const error = new Error("Duplicate project name");
        error.code = 11000;
        throw error;
      }

      const project = projects.find((item) => item._id === id);
      if (!project) return null;
      Object.assign(project, updates);
      return project;
    }),
    findByIdAndDelete: jest.fn(async (id) => {
      const index = projects.findIndex((item) => item._id === id);
      if (index === -1) return null;
      return projects.splice(index, 1)[0];
    }),
    reset: () => {
      projects.length = 0;
      nextId = 200;
    },
  };
});

jest.mock("../models/Task", () => ({
  exists: jest.fn(async () => null),
  deleteMany: jest.fn(),
  updateMany: jest.fn(),
}));

const request = require("supertest");
const Project = require("../models/Project");
const Task = require("../models/Task");
const app = require("../server");

beforeEach(() => {
  Project.reset();
  Task.exists.mockResolvedValue(null);
  jest.clearAllMocks();
});

describe("Project API", () => {
  test("creates, lists, views, updates, and deletes projects", async () => {
    const created = await request(app)
      .post("/api/projects")
      .send({ name: "  Website redesign  " });

    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe("Website redesign");

    const listed = await request(app).get("/api/projects");
    const viewed = await request(app).get(
      `/api/projects/${created.body.data._id}`
    );
    const updated = await request(app)
      .put(`/api/projects/${created.body.data._id}`)
      .send({ name: "  Website refresh  " });
    const deleted = await request(app).delete(
      `/api/projects/${created.body.data._id}`
    );

    expect(listed.status).toBe(200);
    expect(listed.body.count).toBe(1);
    expect(viewed.status).toBe(200);
    expect(viewed.body.data.name).toBe("Website redesign");
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Website refresh");
    expect(deleted.status).toBe(200);
    expect((await request(app).get("/api/projects")).body.count).toBe(0);
  });

  test.each([{}, { name: "" }, { name: "   " }, { name: 42 }])(
    "rejects invalid project names: %j",
    async (body) => {
      const response = await request(app).post("/api/projects").send(body);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Project name is required");
      expect(Project.create).not.toHaveBeenCalled();
    }
  );

  test.each(["", "   ", 42])(
    "rejects invalid project names during update: %j",
    async (name) => {
      const created = await request(app)
        .post("/api/projects")
        .send({ name: "Existing" });

      const response = await request(app)
        .put(`/api/projects/${created.body.data._id}`)
        .send({ name });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Project name is required");
      expect(Project.findByIdAndUpdate).not.toHaveBeenCalled();
    }
  );

  test("accepts a 100-character name and rejects longer names", async () => {
    const accepted = await request(app)
      .post("/api/projects")
      .send({ name: "p".repeat(100) });
    const response = await request(app)
      .post("/api/projects")
      .send({ name: "p".repeat(101) });

    expect(accepted.status).toBe(201);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Project name cannot exceed 100 characters"
    );
  });

  test("rejects duplicate project names", async () => {
    await request(app).post("/api/projects").send({ name: "Launch" });

    const response = await request(app)
      .post("/api/projects")
      .send({ name: "Launch" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A project with this name already exists"
    );
  });

  test("rejects duplicate names during update without changing the project", async () => {
    const first = await request(app)
      .post("/api/projects")
      .send({ name: "Launch" });
    const second = await request(app)
      .post("/api/projects")
      .send({ name: "Review" });

    const response = await request(app)
      .put(`/api/projects/${second.body.data._id}`)
      .send({ name: "Launch" });
    const unchanged = await request(app).get(
      `/api/projects/${second.body.data._id}`
    );

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A project with this name already exists"
    );
    expect(unchanged.body.data.name).toBe("Review");
    expect(first.status).toBe(201);
  });

  test("prevents deleting projects with assigned tasks", async () => {
    const created = await request(app)
      .post("/api/projects")
      .send({ name: "Active project" });
    Task.exists.mockResolvedValue({ _id: "task" });

    const deleted = await request(app).delete(
      `/api/projects/${created.body.data._id}`
    );
    const viewed = await request(app).get(
      `/api/projects/${created.body.data._id}`
    );

    expect(deleted.status).toBe(409);
    expect(deleted.body.message).toMatch(/tasks are assigned/i);
    expect(Task.exists).toHaveBeenCalledWith({
      project: created.body.data._id,
    });
    expect(Project.findByIdAndDelete).not.toHaveBeenCalled();
    expect(Task.deleteMany).not.toHaveBeenCalled();
    expect(Task.updateMany).not.toHaveBeenCalled();
    expect(viewed.status).toBe(200);
  });

  test("rejects malformed project IDs for view, update, and delete", async () => {
    const malformed = await request(app).get("/api/projects/not-an-id");
    const malformedUpdate = await request(app)
      .put("/api/projects/not-an-id")
      .send({ name: "Renamed" });
    const malformedDelete = await request(app).delete(
      "/api/projects/not-an-id"
    );

    expect(malformed.status).toBe(400);
    expect(malformedUpdate.status).toBe(400);
    expect(malformedDelete.status).toBe(400);
    expect(Project.findById).not.toHaveBeenCalled();
    expect(Project.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(Project.findByIdAndDelete).not.toHaveBeenCalled();
  });

  test("returns not found for missing valid project IDs", async () => {
    const missingId = "000000000000000000000099";
    const missingView = await request(app).get(`/api/projects/${missingId}`);
    const missingUpdate = await request(app)
      .put(`/api/projects/${missingId}`)
      .send({ name: "Renamed" });
    const missingDelete = await request(app).delete(
      `/api/projects/${missingId}`
    );

    expect(missingView.status).toBe(404);
    expect(missingUpdate.status).toBe(404);
    expect(missingDelete.status).toBe(404);
  });
});

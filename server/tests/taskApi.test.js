jest.mock("../models/Task", () => {
  const tasks = [];
  let nextId = 1;

  function matches(task, filter) {
    if (
      filter.title &&
      !new RegExp(filter.title.$regex, filter.title.$options).test(task.title)
    ) {
      return false;
    }

    return Object.entries(filter).every(
      ([field, value]) =>
        field === "title" ||
        (task[field] && typeof task[field] === "object"
          ? String(task[field]._id || task[field].id) === String(value)
          : String(task[field]) === String(value))
    );
  }

  return {
    create: jest.fn(async (data) => {
      const id = String(nextId++).padStart(24, "0");
      const now = new Date();
      const task = {
        ...data,
        project: data.project ?? null,
        _id: id,
        createdAt: now,
        updatedAt: now,
      };
      tasks.push(task);
      return task;
    }),
    find: jest.fn((filter) => ({
      sort: jest.fn(async () =>
        tasks.filter((task) => matches(task, filter))
      ),
    })),
    findById: jest.fn(async (id) =>
      tasks.find((item) => item._id === id) || null
    ),
    findByIdAndUpdate: jest.fn(async (id, updates) => {
      const task = tasks.find((item) => item._id === id);
      if (!task) return null;

      Object.assign(task, updates, { updatedAt: new Date() });
      return task;
    }),
    findByIdAndDelete: jest.fn(async (id) => {
      const index = tasks.findIndex((item) => item._id === id);
      if (index === -1) return null;
      return tasks.splice(index, 1)[0];
    }),
    updateMany: jest.fn(async (filter, updates) => {
      let modifiedCount = 0;
      for (const task of tasks) {
        if (matches(task, filter)) {
          for (const field of Object.keys(updates.$unset || {})) {
            delete task[field];
          }
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    }),
    reset: () => {
      tasks.length = 0;
      nextId = 1;
    },
  };
});

jest.mock("../models/Category", () => {
  const categories = [];
  let nextId = 100;

  return {
    create: jest.fn(async ({ name }) => {
      const category = {
        _id: String(nextId++).padStart(24, "0"),
        name,
      };
      categories.push(category);
      return category;
    }),
    exists: jest.fn(async ({ _id }) =>
      categories.some((category) => category._id === _id) ? { _id } : null
    ),
    findById: jest.fn(async (id) =>
      categories.find((category) => category._id === id) || null
    ),
    findByIdAndDelete: jest.fn(async (id) => {
      const index = categories.findIndex((category) => category._id === id);
      if (index === -1) return null;
      return categories.splice(index, 1)[0];
    }),
    reset: () => {
      categories.length = 0;
      nextId = 100;
    },
  };
});

jest.mock("../models/Project", () => ({
  exists: jest.fn(async () => null),
}));

const request = require("supertest");
const Task = require("../models/Task");
const Category = require("../models/Category");
const Project = require("../models/Project");
const app = require("../server");

beforeEach(() => {
  Task.reset();
  Category.reset();
  Project.exists.mockResolvedValue(null);
  jest.clearAllMocks();
});

describe("Task API", () => {
  test("returns the API health status", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "TaskFlow API is running",
    });
  });

  test("creates a task with valid data", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .send({
        title: "Prepare release",
        description: "Review the release checklist",
        priority: "High",
        status: "In Progress",
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      title: "Prepare release",
      description: "Review the release checklist",
      priority: "High",
      status: "In Progress",
    });
  });

  test("creates tasks with reminders disabled by default", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .send({ title: "No reminder" });

    expect(response.status).toBe(201);
    expect(response.body.data.reminderAt).toBeNull();
    expect(response.body.data.reminderEnabled).toBe(false);
  });

  test("creates and updates a future enabled reminder", async () => {
    const reminderAt = "2099-06-01T12:30:00.000Z";
    const created = await request(app)
      .post("/api/tasks")
      .send({
        title: "Review proposal",
        reminderAt,
        reminderEnabled: true,
      });
    const updated = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ reminderAt: "2099-06-02T09:15:00.000Z" });

    expect(created.status).toBe(201);
    expect(created.body.data.reminderAt).toBe(reminderAt);
    expect(created.body.data.reminderEnabled).toBe(true);
    expect(updated.status).toBe(200);
    expect(updated.body.data.reminderAt).toBe("2099-06-02T09:15:00.000Z");
    expect(updated.body.data.reminderEnabled).toBe(true);
  });

  test.each([
    ["invalid date-time", { reminderAt: "not-a-date" }, "Reminder date and time must be valid"],
    ["date without a time zone", { reminderAt: "2099-06-01T12:30" }, "Reminder date and time must be valid"],
    ["impossible calendar date", { reminderAt: "2099-02-30T12:30:00.000Z" }, "Reminder date and time must be valid"],
    ["missing enabled date-time", { reminderEnabled: true }, "An enabled reminder must have a future date and time"],
    ["past enabled date-time", { reminderAt: "2000-01-01T00:00:00.000Z", reminderEnabled: true }, "An enabled reminder must have a future date and time"],
    ["non-boolean enabled state", { reminderEnabled: "true" }, "Reminder enabled state must be a boolean"],
  ])("rejects %s on task creation", async (_caseName, reminder, message) => {
    const response = await request(app)
      .post("/api/tasks")
      .send({ title: "Invalid reminder", ...reminder });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(message);
    expect(Task.create).not.toHaveBeenCalled();
  });

  test("rejects invalid reminder updates without changing saved settings", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({
        title: "Existing reminder",
        reminderAt: "2099-06-01T12:30:00.000Z",
        reminderEnabled: true,
      });
    Task.findByIdAndUpdate.mockClear();

    const invalid = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ reminderEnabled: "yes" });
    const missingTime = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ reminderAt: null });
    const unchanged = await request(app).get("/api/tasks");

    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe(
      "Reminder enabled state must be a boolean"
    );
    expect(missingTime.status).toBe(400);
    expect(missingTime.body.message).toBe(
      "An enabled reminder must have a future date and time"
    );
    expect(Task.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(unchanged.body.data[0].reminderEnabled).toBe(true);
    expect(unchanged.body.data[0].reminderAt).toBe(
      "2099-06-01T12:30:00.000Z"
    );
  });

  test("creates and updates tasks with an existing category", async () => {
    const category = await Category.create({ name: "Planning" });
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Plan release", category: category._id });
    const updated = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ category: null });

    expect(created.status).toBe(201);
    expect(created.body.data.category).toBe(category._id);
    expect(updated.status).toBe(200);
    expect(updated.body.data.category).toBeNull();
  });

  test("creates and updates tasks with an existing project", async () => {
    const projectId = "000000000000000000000201";
    Project.exists.mockResolvedValue({ _id: projectId });

    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Build feature", project: projectId });
    const updated = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ project: null });

    expect(created.status).toBe(201);
    expect(created.body.data.project).toBe(projectId);
    expect(updated.status).toBe(200);
    expect(updated.body.data.project).toBeNull();
  });

  test("creates a task without a project association", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .send({ title: "Personal task" });

    expect(response.status).toBe(201);
    expect(response.body.data.project).toBeNull();
    expect(Project.exists).not.toHaveBeenCalled();
  });

  test("rejects malformed and nonexistent project references on create", async () => {
    Task.create.mockClear();

    const malformed = await request(app)
      .post("/api/tasks")
      .send({ title: "Bad project", project: "not-an-id" });
    const missing = await request(app)
      .post("/api/tasks")
      .send({
        title: "Missing project",
        project: "000000000000000000000099",
      });

    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid project ID");
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Project not found");
    expect(Task.create).not.toHaveBeenCalled();
  });

  test("rejects malformed and nonexistent project references on update", async () => {
    const projectId = "000000000000000000000201";
    Project.exists.mockResolvedValue({ _id: projectId });
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Existing task", project: projectId });
    Task.findByIdAndUpdate.mockClear();
    Project.exists.mockResolvedValue(null);

    const malformed = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ project: "not-an-id" });
    const missing = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ project: "000000000000000000000099" });
    const unchanged = await request(app).get("/api/tasks");

    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid project ID");
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Project not found");
    expect(Task.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(unchanged.body.data[0].project).toBe(projectId);
  });

  test("rejects malformed and nonexistent category references", async () => {
    Task.create.mockClear();

    const malformed = await request(app)
      .post("/api/tasks")
      .send({ title: "Bad category", category: "not-an-id" });
    const missing = await request(app)
      .post("/api/tasks")
      .send({
        title: "Missing category",
        category: "000000000000000000000099",
      });

    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid category ID");
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Category not found");
    expect(Task.create).not.toHaveBeenCalled();
  });

  test("rejects malformed and nonexistent categories when updating a task", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Existing task" });
    Task.findByIdAndUpdate.mockClear();

    const malformed = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ category: "not-an-id" });
    const missing = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ category: "000000000000000000000099" });

    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid category ID");
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Category not found");
    expect(Task.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  test("rejects a task without a title", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .send({ description: "A task without a title" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Task title is required");
  });

  test("fetches all tasks", async () => {
    await request(app).post("/api/tasks").send({ title: "First task" });
    await request(app).post("/api/tasks").send({ title: "Second task" });

    const response = await request(app).get("/api/tasks");

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(2);
    expect(response.body.data.map((task) => task.title)).toEqual(
      expect.arrayContaining(["First task", "Second task"])
    );
  });

  test("searches tasks by title", async () => {
    await request(app)
      .post("/api/tasks")
      .send({ title: "Write release notes" });
    await request(app)
      .post("/api/tasks")
      .send({ title: "Update dependencies" });

    const response = await request(app)
      .get("/api/tasks")
      .query({ search: "release" });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].title).toBe("Write release notes");
  });

  test("filters tasks by status and priority", async () => {
    await request(app)
      .post("/api/tasks")
      .send({ title: "Match", status: "Completed", priority: "High" });
    await request(app)
      .post("/api/tasks")
      .send({ title: "Wrong status", status: "Pending", priority: "High" });
    await request(app)
      .post("/api/tasks")
      .send({ title: "Wrong priority", status: "Completed", priority: "Low" });

    const response = await request(app)
      .get("/api/tasks")
      .query({ status: "Completed", priority: "High" });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].title).toBe("Match");
  });

  test("combines category filtering with search, status, and priority", async () => {
    const category = await Category.create({ name: "Planning" });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release",
        status: "Completed",
        priority: "High",
        category: category._id,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan another release",
        status: "Pending",
        priority: "High",
        category: category._id,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release elsewhere",
        status: "Completed",
        priority: "High",
      });

    const response = await request(app)
      .get("/api/tasks")
      .query({
        search: "release",
        status: "Completed",
        priority: "High",
        category: category._id,
      });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].title).toBe("Plan release");
  });

  test("combines project filtering with search, status, priority, and category", async () => {
    const category = await Category.create({ name: "Planning" });
    const otherCategory = await Category.create({ name: "Operations" });
    const projectId = "000000000000000000000201";
    Project.exists.mockResolvedValue({ _id: projectId });

    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release",
        status: "Completed",
        priority: "High",
        category: category._id,
        project: projectId,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Review project scope",
        status: "Completed",
        priority: "High",
        category: category._id,
        project: projectId,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan low-priority release",
        status: "Completed",
        priority: "Low",
        category: category._id,
        project: projectId,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release in another category",
        status: "Completed",
        priority: "High",
        category: otherCategory._id,
        project: projectId,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release in another project",
        status: "Completed",
        priority: "High",
        category: category._id,
        project: "000000000000000000000202",
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan another release",
        status: "Pending",
        priority: "High",
        category: category._id,
        project: projectId,
      });
    await request(app)
      .post("/api/tasks")
      .send({
        title: "Plan release in another project",
        status: "Completed",
        priority: "High",
        category: category._id,
      });

    const response = await request(app)
      .get("/api/tasks")
      .query({
        search: "release",
        status: "Completed",
        priority: "High",
        category: category._id,
        project: projectId,
      });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].title).toBe("Plan release");
  });

  test("category deletion clears task references without deleting tasks", async () => {
    const category = await Category.create({ name: "Planning" });
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Plan release", category: category._id });

    const deleted = await request(app).delete(
      `/api/categories/${category._id}`
    );
    const tasks = await request(app).get("/api/tasks");

    expect(deleted.status).toBe(200);
    expect(tasks.body.count).toBe(1);
    expect(tasks.body.data[0]._id).toBe(created.body.data._id);
    expect(tasks.body.data[0].category).toBeUndefined();
    expect(Task.updateMany).toHaveBeenCalledWith(
      { category: category._id },
      { $unset: { category: 1 } }
    );
  });

  test("updates an existing task", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Draft", status: "Pending" });

    const response = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .send({ title: "Final draft", status: "Completed" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      title: "Final draft",
      status: "Completed",
    });
  });

  test("deletes an existing task", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "Temporary task" });

    const response = await request(app).delete(
      `/api/tasks/${created.body.data._id}`
    );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const list = await request(app).get("/api/tasks");
    expect(list.body.count).toBe(0);
  });
});

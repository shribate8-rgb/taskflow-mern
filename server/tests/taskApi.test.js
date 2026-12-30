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
      ([field, value]) => field === "title" || task[field] === value
    );
  }

  return {
    create: jest.fn(async (data) => {
      const id = String(nextId++).padStart(24, "0");
      const now = new Date();
      const task = {
        ...data,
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
    reset: () => {
      tasks.length = 0;
      nextId = 1;
    },
  };
});

const request = require("supertest");
const Task = require("../models/Task");
const app = require("../server");

beforeEach(() => {
  Task.reset();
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

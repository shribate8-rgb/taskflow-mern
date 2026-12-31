const mongoose = require("mongoose");
const Category = require("../models/Category");
const Project = require("../models/Project");
const Task = require("../models/Task");

const INVALID_CATEGORY = Symbol("invalid category");
const INVALID_PROJECT = Symbol("invalid project");
const INVALID_REMINDER = Symbol("invalid reminder");

async function validateCategoryId(categoryId, res) {
  if (categoryId === undefined) return undefined;
  if (categoryId === null || categoryId === "") return null;

  if (typeof categoryId !== "string" || !mongoose.isValidObjectId(categoryId)) {
    res.status(400).json({
      success: false,
      message: "Invalid category ID",
    });
    return INVALID_CATEGORY;
  }

  const categoryExists = await Category.exists({ _id: categoryId });
  if (!categoryExists) {
    res.status(404).json({
      success: false,
      message: "Category not found",
    });
    return INVALID_CATEGORY;
  }

  return categoryId;
}

async function validateProjectId(projectId, res) {
  if (projectId === undefined) return undefined;
  if (projectId === null || projectId === "") return null;

  if (typeof projectId !== "string" || !mongoose.isValidObjectId(projectId)) {
    res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
    return INVALID_PROJECT;
  }

  const projectExists = await Project.exists({ _id: projectId });
  if (!projectExists) {
    res.status(404).json({
      success: false,
      message: "Project not found",
    });
    return INVALID_PROJECT;
  }

  return projectId;
}

function validateReminderSettings(reminderAt, reminderEnabled, res) {
  if (
    reminderEnabled !== undefined &&
    typeof reminderEnabled !== "boolean"
  ) {
    res.status(400).json({
      success: false,
      message: "Reminder enabled state must be a boolean",
    });
    return INVALID_REMINDER;
  }

  let parsedReminder = reminderAt;
  if (reminderAt !== undefined && reminderAt !== null && reminderAt !== "") {
    const match =
      typeof reminderAt === "string" &&
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(
        reminderAt
      );
    const year = match ? Number(match[1]) : 0;
    const month = match ? Number(match[2]) : 0;
    const day = match ? Number(match[3]) : 0;
    const hour = match ? Number(match[4]) : 0;
    const minute = match ? Number(match[5]) : 0;
    const second = match && match[6] ? Number(match[6]) : 0;
    const leapYear =
      year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [
      31,
      leapYear ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ];

    if (
      !match ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > daysInMonth[month - 1] ||
      hour > 23 ||
      minute > 59 ||
      second > 59 ||
      !Number.isFinite(Date.parse(reminderAt))
    ) {
      res.status(400).json({
        success: false,
        message: "Reminder date and time must be valid",
      });
      return INVALID_REMINDER;
    }

    parsedReminder = new Date(reminderAt);
  } else if (reminderAt === "" || reminderAt === null) {
    parsedReminder = null;
  }

  if (
    reminderEnabled === true &&
    (!parsedReminder || parsedReminder.getTime() <= Date.now())
  ) {
    res.status(400).json({
      success: false,
      message: "An enabled reminder must have a future date and time",
    });
    return INVALID_REMINDER;
  }

  return { reminderAt: parsedReminder, reminderEnabled };
}

// GET /api/tasks
exports.getTasks = async (req, res, next) => {
  try {
    const { search = "", status, priority, category, project } = req.query;

    const filter = {};

    if (search.trim()) {
      filter.title = {
        $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    if (category) {
      const categoryId = await validateCategoryId(category, res);
      if (categoryId === INVALID_CATEGORY) return;
      filter.category = categoryId;
    }

    if (project) {
      const projectId = await validateProjectId(project, res);
      if (projectId === INVALID_PROJECT) return;
      filter.project = projectId;
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });

    res.json({ success: true, count: tasks.length, data: tasks });
  } catch (error) {
    next(error);
  }
};

// POST /api/tasks
exports.createTask = async (req, res, next) => {
  try {
    const {
      title,
      description,
      priority,
      status,
      dueDate,
      category,
      project,
      reminderAt,
      reminderEnabled,
    } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required",
      });
    }

    const categoryId = await validateCategoryId(category, res);
    if (categoryId === INVALID_CATEGORY) return;

    const projectId = await validateProjectId(project, res);
    if (projectId === INVALID_PROJECT) return;

    const reminder = validateReminderSettings(
      reminderAt,
      reminderEnabled,
      res
    );
    if (reminder === INVALID_REMINDER) return;

    const task = await Task.create({
      title: title.trim(),
      description,
      priority,
      status,
      category: categoryId,
      project: projectId,
      dueDate: dueDate || null,
      reminderAt: reminder.reminderAt ?? null,
      reminderEnabled: reminder.reminderEnabled ?? false,
    });

    res.status(201).json({
      success: true,
      message: "Task created successfully",
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/tasks/:id
exports.updateTask = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const updates = { ...req.body };

    if ("title" in updates) {
      if (typeof updates.title !== "string" || !updates.title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Task title is required",
        });
      }

      updates.title = updates.title.trim();
    }

    if ("category" in updates) {
      updates.category = await validateCategoryId(updates.category, res);
      if (updates.category === INVALID_CATEGORY) return;
    }

    if ("project" in updates) {
      updates.project = await validateProjectId(updates.project, res);
      if (updates.project === INVALID_PROJECT) return;
    }

    if ("reminderAt" in updates || "reminderEnabled" in updates) {
      let currentTask = null;
      if (!("reminderAt" in updates) || !("reminderEnabled" in updates)) {
        currentTask = await Task.findById(req.params.id);
        if (!currentTask) {
          return res.status(404).json({
            success: false,
            message: "Task not found",
          });
        }
      }

      const reminder = validateReminderSettings(
        "reminderAt" in updates ? updates.reminderAt : currentTask.reminderAt,
        "reminderEnabled" in updates
          ? updates.reminderEnabled
          : currentTask.reminderEnabled,
        res
      );
      if (reminder === INVALID_REMINDER) return;

      updates.reminderAt = reminder.reminderAt;
      updates.reminderEnabled = reminder.reminderEnabled;
    }

    delete updates._id;
    delete updates.__v;
    delete updates.createdAt;
    delete updates.updatedAt;

    const task = await Task.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    res.json({
      success: true,
      message: "Task updated successfully",
      data: task,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/tasks/:id
exports.deleteTask = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findByIdAndDelete(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    res.json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
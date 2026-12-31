const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");

const MAX_PROJECT_NAME_LENGTH = 100;

function readProjectName(req, res) {
  const name = req.body && req.body.name;

  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({
      success: false,
      message: "Project name is required",
    });
    return null;
  }

  const trimmedName = name.trim();
  if (trimmedName.length > MAX_PROJECT_NAME_LENGTH) {
    res.status(400).json({
      success: false,
      message: `Project name cannot exceed ${MAX_PROJECT_NAME_LENGTH} characters`,
    });
    return null;
  }

  return trimmedName;
}

function respondToDuplicateName(error, res, next) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A project with this name already exists",
    });
  }

  return next(error);
}

exports.getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find().sort({ name: 1 });
    res.json({ success: true, count: projects.length, data: projects });
  } catch (error) {
    next(error);
  }
};

exports.getProject = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    res.json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

exports.createProject = async (req, res, next) => {
  const name = readProjectName(req, res);
  if (name === null) return;

  try {
    const project = await Project.create({ name });
    res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: project,
    });
  } catch (error) {
    respondToDuplicateName(error, res, next);
  }
};

exports.updateProject = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  const name = readProjectName(req, res);
  if (name === null) return;

  try {
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { name },
      { new: true, runValidators: true }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    res.json({
      success: true,
      message: "Project updated successfully",
      data: project,
    });
  } catch (error) {
    respondToDuplicateName(error, res, next);
  }
};

exports.deleteProject = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const hasTasks = await Task.exists({ project: req.params.id });
    if (hasTasks) {
      return res.status(409).json({
        success: false,
        message:
          "Project cannot be deleted while tasks are assigned to it. Reassign or remove those task associations first.",
      });
    }

    await Project.findByIdAndDelete(req.params.id);
    res.json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

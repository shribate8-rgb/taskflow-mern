const mongoose = require("mongoose");
const Category = require("../models/Category");
const Task = require("../models/Task");

const MAX_CATEGORY_NAME_LENGTH = 50;

function readCategoryName(req, res) {
  const name = req.body && req.body.name;

  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({
      success: false,
      message: "Category name is required",
    });
    return null;
  }

  const trimmedName = name.trim();
  if (trimmedName.length > MAX_CATEGORY_NAME_LENGTH) {
    res.status(400).json({
      success: false,
      message: `Category name cannot exceed ${MAX_CATEGORY_NAME_LENGTH} characters`,
    });
    return null;
  }

  return trimmedName;
}

function respondToDuplicateName(error, res, next) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A category with this name already exists",
    });
  }

  return next(error);
}

exports.getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.json({ success: true, count: categories.length, data: categories });
  } catch (error) {
    next(error);
  }
};

exports.createCategory = async (req, res, next) => {
  const name = readCategoryName(req, res);
  if (name === null) return;

  try {
    const category = await Category.create({ name });
    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    respondToDuplicateName(error, res, next);
  }
};

exports.updateCategory = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid category ID",
    });
  }

  const name = readCategoryName(req, res);
  if (name === null) return;

  try {
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    res.json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    respondToDuplicateName(error, res, next);
  }
};

exports.deleteCategory = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid category ID",
    });
  }

  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    await Task.updateMany(
      { category: req.params.id },
      { $unset: { category: 1 } }
    );
    await Category.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

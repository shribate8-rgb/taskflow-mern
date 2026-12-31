const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
      maxlength: [100, "Project name cannot exceed 100 characters"],
      unique: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);

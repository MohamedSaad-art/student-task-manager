const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: "workspace-profile",
  },
  fullName: {
    type: String,
    trim: true,
    maxlength: [100, "Full name cannot exceed 100 characters"],
    default: "",
  },
  email: {
    type: String,
    trim: true,
    maxlength: [254, "Email cannot exceed 254 characters"],
    default: "",
  },
  photoUrl: {
    type: String,
    trim: true,
    maxlength: [2048, "Profile photo URL cannot exceed 2048 characters"],
    default: "",
  },
  photoData: {
    type: String,
    maxlength: [2796240, "Profile photo cannot exceed 2 MB"],
    default: "",
  },
  college: {
    type: String,
    trim: true,
    maxlength: [150, "College or university cannot exceed 150 characters"],
    default: "",
  },
  state: {
    type: String,
    trim: true,
    maxlength: [100, "State or union territory cannot exceed 100 characters"],
    default: "",
  },
  district: {
    type: String,
    trim: true,
    maxlength: [100, "District cannot exceed 100 characters"],
    default: "",
  },
  city: {
    type: String,
    trim: true,
    maxlength: [100, "City cannot exceed 100 characters"],
    default: "",
  },
  degree: {
    type: String,
    trim: true,
    maxlength: [100, "Degree cannot exceed 100 characters"],
    default: "",
  },
  department: {
    type: String,
    trim: true,
    maxlength: [120, "Department or course cannot exceed 120 characters"],
    default: "",
  },
  currentYear: {
    type: String,
    trim: true,
    maxlength: [80, "Current year or semester cannot exceed 80 characters"],
    default: "",
  },
  currentYearNumber: {
    type: Number,
    min: [1, "Current year must be between 1 and 10"],
    max: [10, "Current year must be between 1 and 10"],
    default: null,
  },
  currentSemesterNumber: {
    type: Number,
    min: [1, "Current semester must be between 1 and 12"],
    max: [12, "Current semester must be between 1 and 12"],
    default: null,
  },
  graduationYear: {
    type: Number,
    min: [1900, "Graduation year must be between 1900 and 2200"],
    max: [2200, "Graduation year must be between 1900 and 2200"],
    default: null,
  },
  summary: {
    type: String,
    trim: true,
    maxlength: [1000, "Professional summary cannot exceed 1000 characters"],
    default: "",
  },
}, {
  timestamps: true,
  versionKey: false,
});

module.exports = mongoose.model("Profile", profileSchema);

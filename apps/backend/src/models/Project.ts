import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

projectSchema.index({ userId: 1, createdAt: -1 });

export const ProjectModel: Model<IProject> =
  mongoose.models.Project ?? mongoose.model<IProject>("Project", projectSchema);

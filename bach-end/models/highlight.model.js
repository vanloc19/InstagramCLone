import mongoose from 'mongoose';

const highlightItemSchema = new mongoose.Schema(
  {
    media: {
      type: String,
      required: true,
    },
    mediaType: {
      type: String,
      enum: ['image', 'video'],
      default: 'image',
    },
    caption: {
      type: String,
      default: '',
      maxlength: 200,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const highlightSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    coverUrl: {
      type: String,
      default: '',
    },
    items: {
      type: [highlightItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Highlight =
  mongoose.models.Highlight || mongoose.model('Highlight', highlightSchema);

export default Highlight;

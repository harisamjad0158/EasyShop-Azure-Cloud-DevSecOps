import mongoose from 'mongoose';

const money = { type: Number, min: 0, max: 1000000, validate: Number.isFinite };

const productSchema = new mongoose.Schema(
  {
    /** Unique catalogue id: the source id, or "<id>-2" for a repeated source id. */
    originalId: { type: String, required: true, unique: true },
    /** Id exactly as written in .db/db.json (four ids are used twice there). */
    sourceId: { type: String },
    /** Position in .db/db.json, used to order "new arrivals". */
    sourceIndex: { type: Number },
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { ...money, required: true },
    oldPrice: money,
    categories: [{ type: String }],
    image: [{ type: String }],
    rating: { type: Number, default: 0, min: 0, max: 5, validate: Number.isFinite },
    sales: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
    amount: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    shop_category: { type: String, required: true },
    unit_of_measure: { type: String },
    colors: [{ type: String }],
    sizes: [{ type: String }],
    authors: [{ type: String }],
  },
  { timestamps: true },
);

productSchema.index({ shop_category: 1, categories: 1 });
productSchema.index({ sourceIndex: -1 });

export default mongoose.models.Product || mongoose.model('Product', productSchema);

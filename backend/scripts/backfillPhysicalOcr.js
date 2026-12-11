// scripts/backfillPhysicalOcr.js
import mongoose from "mongoose";
import "dotenv/config";
import { OcrSubmission } from "../src/modules/ocrmodule/ocrSubmission.model.js";
import { MilkRecord } from "../src/modules/milkrecords/milkRecord.model.js";
import { resolveEffectivePrice } from "../src/modules/milk-prices/milkPrice.service.js";

const DRY = process.argv.includes("--dry");
await mongoose.connect(process.env.MONGO_URI);

const subs = await OcrSubmission.find({ status: "RECONCILED" }).sort({ createdAt: 1 }).lean();
for (const sub of subs) {
    const price = await resolveEffectivePrice(sub.milkmanId, sub.farmerId, "COW");
    const ops = (sub.entries || [])
        .filter((e) => e.date && e.session && Number(e.quantityLitres) > 0)
        .map((e) => ({
            updateOne: {
                filter: { milkmanId: sub.milkmanId, farmerId: sub.farmerId, date: e.date, session: e.session },
                update: {
                    $set: {
                        cattleType: "COW",
                        quantityLitres: Number(e.quantityLitres),
                        pricePerLitre: price,
                        totalAmount: Number((Number(e.quantityLitres) * price).toFixed(2)),
                        source: "PHYSICAL_OCR",
                        isReconciled: true,
                    },
                },
                upsert: true,
            },
        }));
    console.log(String(sub._id), ops.length, "records");
    if (ops.length && !DRY) await MilkRecord.bulkWrite(ops, { ordered: false });
}
await mongoose.disconnect();
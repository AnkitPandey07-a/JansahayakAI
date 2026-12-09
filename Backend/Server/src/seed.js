import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { User } from "./modules/user/user.model.js";
import mongoose from "mongoose";
import { seedGovernmentSchemes } from "./modules/scheme/governmentSchemes.seed.js";
import { ROLES } from "./constants/roles.js";

dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    // Find or create a demo admin user for createdBy reference
    let adminUser = await User.findOne({ role: ROLES.ADMIN });
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminUser) {
      if (adminEmail && adminPassword && adminPassword.length >= 8) {
        adminUser = await User.findOne({ email: adminEmail });
        if (adminUser) {
          adminUser.role = ROLES.ADMIN;
          adminUser.isVerified = true;
          adminUser.password = adminPassword;
        } else {
          adminUser = new User({
            fullName: "JanSahayak Admin",
            email: adminEmail,
            password: adminPassword,
            role: ROLES.ADMIN,
            isVerified: true,
          });
        }
        await adminUser.save();
        console.log("Admin account ready.");
      }
    } else if (adminEmail && adminPassword && adminPassword.length >= 8) {
      adminUser.email = adminEmail;
      adminUser.role = ROLES.ADMIN;
      adminUser.isVerified = true;
      adminUser.password = adminPassword;
      await adminUser.save();
      console.log("Admin account ready.");
    }

    const createdById = adminUser ? adminUser._id : new mongoose.Types.ObjectId();

    const result = await seedGovernmentSchemes({ createdBy: createdById });
    console.log(`Government schemes seeded: ${result.inserted} inserted, ${result.matched} already present.`);

    process.exit(0);
  } catch (error) {
    console.error("Error seeding government scheme data:", error);
    process.exit(1);
  }
};

seedData();

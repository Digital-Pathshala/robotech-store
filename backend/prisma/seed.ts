import bcrypt from "bcryptjs";
import { PrismaClient, ProductType, PaymentMethod, PolicyCategory, PublishStatus } from "@prisma/client";

export class DatabaseSeeder {
  private readonly prisma = new PrismaClient();

  public async run(): Promise<void> {
    try {
      await this.seedUsers();
      const categoryMap = await this.seedCategories();
      await this.seedProducts(categoryMap);
      await this.seedServices();
      await this.seedContactInfo();
      await this.seedPolicies();
      await this.seedPaymentQrs();
      console.log("Seed completed.");
    } catch (err) {
      console.error(err);
      process.exitCode = 1;
    } finally {
      await this.prisma.$disconnect();
    }
  }

  private async seedUsers(): Promise<void> {
    const adminPassword = await bcrypt.hash("Admin@1234", 10);
    const customerPassword = await bcrypt.hash("hemkhadka@robotechstore.com", 10);

    await this.prisma.user.upsert({
      where: { email: "admin@robotechstore.com" },
      update: {},
      create: {
        email: "admin@robotechstore.com",
        passwordHash: adminPassword,
        fullName: "Robotech Admin",
        role: "ADMIN",
        phone: "9800000000",
        address: "Itahari-2, Sunsari",
      },
    });

    await this.prisma.user.upsert({
      where: { email: "hemkhadka@robotechstore.com" },
      update: {},
      create: {
        email: "hemkhadka@robotechstore.com",
        passwordHash: customerPassword,
        fullName: "Hem Khadka",
        role: "CUSTOMER",
        phone: "9877777777",
        address: "Itahari-2, Sunsari",
        school: "Awareness Secondary School",
        discoverySource: ["YouTube", "Robotech Nepal"],
      },
    });
  }

  private async seedCategories(): Promise<Map<string, string>> {
    const categories = [
      { name: "Robotics & STEM", slug: "robotics-stem", displayOrder: 1 },
      { name: "Components", slug: "components", displayOrder: 2 },
      { name: "Coding & Maker", slug: "coding-maker", displayOrder: 3 },
      { name: "Stationery", slug: "stationery", displayOrder: 4 },
      { name: "School Suppliers", slug: "school-suppliers", displayOrder: 5 },
    ];

    const categoryMap = new Map<string, string>();
    for (const cat of categories) {
      const record = await this.prisma.category.upsert({
        where: { slug: cat.slug },
        update: { name: cat.name, displayOrder: cat.displayOrder },
        create: cat,
      });
      categoryMap.set(cat.slug, record.id);
    }
    return categoryMap;
  }

  private async seedProducts(categoryMap: Map<string, string>): Promise<void> {
    const components = [
      {
        name: "Arduino Uno R3",
        slug: "arduino-uno-r3",
        sku: "RT-ARD-001",
        categorySlug: "coding-maker",
        type: ProductType.COMPONENT,
        shortDescription: "Microcontroller board based on ATmega328P",
        price: 1450,
        discountPercent: 10,
        stockQuantity: 45,
        isBestseller: true,
        specs: { Voltage: "5V", Pins: "14 Digital / 6 Analog" },
      },
      {
        name: "HC-SR04 Ultrasonic Sensor",
        slug: "hc-sr04-ultrasonic-sensor",
        sku: "RT-SEN-002",
        categorySlug: "components",
        type: ProductType.COMPONENT,
        shortDescription: "Non-contact distance measurement sensor (2cm - 400cm)",
        price: 220,
        discountPercent: 10,
        stockQuantity: 120,
        isPopular: true,
        specs: { Voltage: "5V", Range: "2cm - 400cm" },
      },
      {
        name: "L298N Motor Driver",
        slug: "l298n-motor-driver",
        sku: "RT-DRV-003",
        categorySlug: "components",
        type: ProductType.COMPONENT,
        shortDescription: "Dual H-bridge motor driver module for robotics",
        price: 380,
        discountPercent: 5,
        stockQuantity: 60,
        isNew: true,
        specs: { Channels: "2 DC / 1 Stepper", MaxCurrent: "2A" },
      },
      {
        name: "IR Line Sensor",
        slug: "ir-line-sensor",
        sku: "RT-SEN-004",
        categorySlug: "components",
        type: ProductType.COMPONENT,
        shortDescription: "Infrared obstacle & line tracking sensor module",
        price: 150,
        discountPercent: 0,
        stockQuantity: 90,
        specs: { Voltage: "3.3V - 5V", Output: "Digital" },
      },
      {
        name: "Line Follower Robot Kit",
        slug: "line-follower-robot-kit",
        sku: "RT-KIT-101",
        categorySlug: "robotics-stem",
        type: ProductType.KIT,
        shortDescription: "Complete DIY beginner robotics kit with Arduino & sensors",
        price: 2900,
        discountPercent: 12,
        stockQuantity: 20,
        isBestseller: true,
        isPopular: true,
        specs: { Level: "Beginner", Time: "3 hours" },
      },
    ];

    for (const item of components) {
      const categoryId = categoryMap.get(item.categorySlug)!;
      await this.prisma.product.upsert({
        where: { slug: item.slug },
        update: {},
        create: {
          categoryId,
          name: item.name,
          slug: item.slug,
          sku: item.sku,
          type: item.type,
          shortDescription: item.shortDescription,
          description: item.shortDescription,
          price: item.price,
          discountPercent: item.discountPercent,
          stockQuantity: item.stockQuantity,
          specs: item.specs,
          isBestseller: item.isBestseller ?? false,
          isNew: item.isNew ?? false,
          isPopular: item.isPopular ?? false,
        },
      });
    }
  }

  private async seedServices(): Promise<void> {
    const services = [
      { title: "Teacher Training", slug: "teacher-training", description: "Hands-on robotics & STEM workshops for school educators.", sortOrder: 1 },
      { title: "Exhibition Guidance", slug: "exhibition-guidance", description: "Mentor support for science fairs and robotics exhibitions.", sortOrder: 2 },
      { title: "Project Guidance", slug: "project-guidance", description: "Step-by-step guidance for student engineering projects.", sortOrder: 3 },
      { title: "Science Guidance", slug: "science-guidance", description: "Curriculum-aligned science lab planning and kits.", sortOrder: 4 },
    ];

    for (const s of services) {
      await this.prisma.service.upsert({
        where: { slug: s.slug },
        update: s,
        create: s,
      });
    }
  }

  private async seedContactInfo(): Promise<void> {
    const existingContact = await this.prisma.contactInfo.findFirst();
    if (!existingContact) {
      await this.prisma.contactInfo.create({
        data: {
          email: "support@robotechstore.com",
          phone: "+977-9800000000",
          address: "Itahari-2, Sunsari, Nepal",
          isActive: true,
        },
      });
    }
  }

  private async seedPolicies(): Promise<void> {
    const policies = [
      {
        title: "Terms & Conditions",
        slug: "terms-and-conditions",
        category: PolicyCategory.TERMS,
        displayOrder: "footer",
        description: "Terms of use for Robotech Store.",
        content: "Standard B2B and student ordering terms apply.",
        status: PublishStatus.PUBLISHED,
      },
      {
        title: "Return Policy",
        slug: "return-policy",
        category: PolicyCategory.RETURN,
        displayOrder: "footer",
        description: "Return and replacement policy.",
        content: "Defective electronics can be returned within 7 days of delivery.",
        status: PublishStatus.PUBLISHED,
      },
      {
        title: "Support Policy",
        slug: "support-policy",
        category: PolicyCategory.WARRANTY,
        displayOrder: "support page",
        description: "Technical and campus order support.",
        content: "Reach our support team via WhatsApp or the Service Inquiry portal.",
        status: PublishStatus.PUBLISHED,
      },
      {
        title: "Privacy Policy",
        slug: "privacy-policy",
        category: PolicyCategory.PRIVACY,
        displayOrder: "footer",
        description: "How we protect customer data.",
        content: "Your contact and order details are strictly used for fulfillment.",
        status: PublishStatus.PUBLISHED,
      },
    ];

    for (const p of policies) {
      await this.prisma.supportPolicy.upsert({
        where: { slug: p.slug },
        update: {},
        create: p,
      });
    }
  }

  private async seedPaymentQrs(): Promise<void> {
    const existingQr = await this.prisma.paymentQr.findFirst();
    if (!existingQr) {
      await this.prisma.paymentQr.createMany({
        data: [
          { method: PaymentMethod.ESEWA, qrImageUrl: "/qr/esewa.webp", displayOrder: 1, isActive: true },
          { method: PaymentMethod.KHALTI, qrImageUrl: "/qr/khalti.webp", displayOrder: 2, isActive: true },
          { method: PaymentMethod.BANK_TRANSFER, qrImageUrl: "/qr/bank.webp", displayOrder: 3, isActive: true },
        ],
      });
    }
  }
}

const seeder = new DatabaseSeeder();
void seeder.run();

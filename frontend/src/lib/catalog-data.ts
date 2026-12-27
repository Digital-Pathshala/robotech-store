export interface CatalogItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  type: "COMPONENT" | "KIT" | "PROJECT";
  price: number;
  discountPercent: number;
  stock: number;
  description: string;
  badge?: "Bestseller" | "New" | "Popular";
}

export const CATEGORIES = [
  { name: "Robotics & STEM", slug: "robotics-stem", count: 24, desc: "Complete DIY robot kits & STEM packs" },
  { name: "Components", slug: "components", count: 140, desc: "Sensors, drivers, actuators & modules" },
  { name: "Coding & Maker", slug: "coding-maker", count: 48, desc: "Arduino, ESP32, Raspberry Pi boards" },
  { name: "Stationery", slug: "stationery", count: 32, desc: "Lab notebooks, tools & organizers" },
  { name: "School Suppliers", slug: "school-suppliers", count: 19, desc: "Bulk classroom kits & VAT invoices" },
];

export const SERVICES = [
  { title: "Teacher Training", desc: "Hands-on STEM & robotics workshops tailored for school faculty." },
  { title: "Exhibition Guidance", desc: "Expert mentorship for science fairs and robotics competitions." },
  { title: "Project Guidance", desc: "Step-by-step engineering help from ideation to final demo." },
  { title: "Science Guidance", desc: "Curriculum-aligned science lab planning and kit sourcing." },
];

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: "p-uno",
    slug: "arduino-uno-r3",
    name: "Arduino Uno R3",
    category: "Coding & Maker",
    categorySlug: "coding-maker",
    type: "COMPONENT",
    price: 1450,
    discountPercent: 10,
    stock: 45,
    description: "ATmega328P microcontroller board with 14 digital I/O pins and 6 analog inputs.",
    badge: "Bestseller",
  },
  {
    id: "p-hcsr04",
    slug: "hc-sr04-ultrasonic-sensor",
    name: "HC-SR04 Ultrasonic Sensor",
    category: "Components",
    categorySlug: "components",
    type: "COMPONENT",
    price: 220,
    discountPercent: 10,
    stock: 120,
    description: "Non-contact distance measurement module (2cm to 400cm) for obstacle avoidance.",
    badge: "Popular",
  },
  {
    id: "p-l298n",
    slug: "l298n-motor-driver",
    name: "L298N Motor Driver",
    category: "Components",
    categorySlug: "components",
    type: "COMPONENT",
    price: 380,
    discountPercent: 5,
    stock: 60,
    description: "Dual H-bridge motor driver module supporting 2 DC motors or 1 stepper motor.",
    badge: "New",
  },
  {
    id: "p-ir",
    slug: "ir-line-sensor",
    name: "IR Line Sensor",
    category: "Components",
    categorySlug: "components",
    type: "COMPONENT",
    price: 150,
    discountPercent: 0,
    stock: 90,
    description: "Infrared reflective sensor for line follower and edge-detection robots.",
  },
  {
    id: "p-lfr",
    slug: "line-follower-robot-kit",
    name: "Line Follower Robot Kit",
    category: "Robotics & STEM",
    categorySlug: "robotics-stem",
    type: "KIT",
    price: 2900,
    discountPercent: 12,
    stock: 20,
    description: "Complete beginner robotics bundle with Arduino Uno R3, IR sensors, L298N, and chassis.",
    badge: "Bestseller",
  },
  {
    id: "p-audio",
    slug: "pam8302a-audio-amplifier",
    name: "PAM8302A Audio Amplifier",
    category: "Components",
    categorySlug: "components",
    type: "COMPONENT",
    price: 320,
    discountPercent: 12,
    stock: 70,
    description: "Compact 2.5W Class-D mono audio amplifier breakout for maker sound projects.",
    badge: "Popular",
  },
];

export const TRUSTED_INSTITUTES = [
  "Awareness Secondary School",
  "Itahari Namuna College",
  "Koseli Science Academy",
  "Biratnagar Tech Institute",
  "Kathmandu STEM Hub",
];

export function discountedPrice(price: number, discountPercent: number): number {
  return Math.round(price - (price * discountPercent) / 100);
}

export function formatRs(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`;
}

/**
 * Seeds a realistic demo dataset and the bootstrap administrator account.
 *
 *   npm run seed            # add missing demo data, keep existing rows
 *   npm run seed -- --reset # wipe the database first (requires ALLOW_DB_RESET=true)
 *
 * Run with:  npx tsx scripts/seed.ts [--reset]
 */
import { randomBytes } from "node:crypto";
import { execute, getDb, newId, nowIso, queryOne, transaction } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const RESET = process.argv.includes("--reset");
const SEED_DEMO = process.env.SEED_DEMO_DATA !== "false";

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 864e5).toISOString();
}

function dateAgo(days: number): string {
  return daysAgo(days).slice(0, 10);
}

getDb();

if (RESET) {
  if (process.env.ALLOW_DB_RESET !== "true") {
    console.error("Refusing to reset: set ALLOW_DB_RESET=true for this command.");
    process.exit(1);
  }
  transaction(() => {
    for (const table of ["claims", "flags", "items", "sessions", "audit_log", "users"]) {
      execute(`DELETE FROM ${table}`);
    }
  });
  console.log("· database cleared");
}

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: "student" | "admin";
  department: string;
  phone: string;
}

const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@campus.edu").toLowerCase();
const adminPassword =
  process.env.SEED_ADMIN_PASSWORD && process.env.SEED_ADMIN_PASSWORD.length >= 8
    ? process.env.SEED_ADMIN_PASSWORD
    : randomBytes(8).toString("base64url") + "A1";

const users: SeedUser[] = [
  {
    name: process.env.SEED_ADMIN_NAME || "Registry Administrator",
    email: adminEmail,
    password: adminPassword,
    role: "admin",
    department: "Student Services",
    phone: "022 4000 1000",
  },
  {
    name: "Ananya Deshpande",
    email: "ananya@college.edu",
    password: "Student@2026",
    role: "student",
    department: "BSc IT — Second year",
    phone: "9820011223",
  },
  {
    name: "Rahul Sharma",
    email: "rahul@college.edu",
    password: "Student@2026",
    role: "student",
    department: "BSc IT — First year",
    phone: "9876543210",
  },
  {
    name: "Priya Mehta",
    email: "priya@college.edu",
    password: "Student@2026",
    role: "student",
    department: "BCom — Third year",
    phone: "9123456789",
  },
  {
    name: "Aman Verma",
    email: "aman@college.edu",
    password: "Student@2026",
    role: "student",
    department: "BSc CS — First year",
    phone: "9000012345",
  },
  {
    name: "Sara Khan",
    email: "sara@college.edu",
    password: "Student@2026",
    role: "student",
    department: "BA — Second year",
    phone: "9765432108",
  },
];

// Demo students exist only for local evaluation.
const seedUsers = SEED_DEMO ? users : users.filter((user) => user.role === "admin");

const userIds = new Map<string, string>();
let createdAdmin = false;

transaction(() => {
  for (const user of seedUsers) {
    const existing = queryOne<{ id: string }>(
      "SELECT id FROM users WHERE email = ? COLLATE NOCASE",
      [user.email],
    );
    if (existing) {
      userIds.set(user.email, existing.id);
      continue;
    }
    const id = newId();
    execute(
      `INSERT INTO users (id, name, email, password_hash, role, status, department, phone, created_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      [
        id,
        user.name,
        user.email,
        hashPassword(user.password),
        user.role,
        user.department,
        user.phone,
        daysAgo(120),
      ],
    );
    userIds.set(user.email, id);
    if (user.role === "admin") createdAdmin = true;
  }
});

const uid = (email: string): string => {
  const id = userIds.get(email);
  if (!id) throw new Error(`Seed user missing: ${email}`);
  return id;
};

const itemCount = queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM items")?.n ?? 0;

if (!SEED_DEMO) {
  console.log("· demo data disabled (SEED_DEMO_DATA=false) — administrator only");
} else if (itemCount === 0) {
  const seedItems: {
    type: "Lost" | "Found";
    title: string;
    category: string;
    description: string;
    secret: string;
    location: string;
    day: number;
    status: "pending" | "active" | "claimed" | "recovered";
    reporter: string;
    photoHint?: string;
  }[] = [
    {
      type: "Lost",
      title: "Black leather wallet with a stitched corner",
      category: "Wallets & Bags",
      description:
        "WildHorn bi-fold wallet, black leather, one corner stitched with white thread. Contains my college ID and a metro card. Lost somewhere between the canteen and the library staircase.",
      secret: "My library card is in the inner slot, name written in blue ink.",
      location: "Canteen block to library staircase",
      day: 1,
      status: "active",
      reporter: "rahul@college.edu",
    },
    {
      type: "Found",
      title: "Blue Milton water bottle with a red lid",
      category: "Keys & Personal",
      description:
        "Stainless steel 1-litre Milton bottle, blue body, red cap. Left on the window sill of the library reading room. Keeping it at the issue desk for now.",
      secret: "There is a small dent near the base and a school sticker on the back.",
      location: "Library reading room, 2nd floor",
      day: 1,
      status: "active",
      reporter: "priya@college.edu",
    },
    {
      type: "Lost",
      title: "Casio fx-991EX scientific calculator",
      category: "Electronics",
      description:
        "Casio Classwiz calculator with an IT department sticker on the back cover. The slide cover has a crack at the top right. Last used in the second-floor computer lab.",
      secret: "My roll number is written inside the battery cover.",
      location: "Computer lab 3, ground floor",
      day: 2,
      status: "active",
      reporter: "aman@college.edu",
    },
    {
      type: "Found",
      title: "Student ID card in a navy lanyard",
      category: "ID & Documents",
      description:
        "First-year identity card found near the auditorium corridor after the orientation session. Card is with the security cabin. Please describe the name on the card to claim it.",
      secret: "Name begins with S and the card has a small scratch across the photo.",
      location: "Main auditorium corridor",
      day: 3,
      status: "recovered",
      reporter: "sara@college.edu",
    },
    {
      type: "Lost",
      title: "Grey cotton hoodie, size M",
      category: "Clothing & Accessories",
      description:
        "Plain grey hoodie with a drawstring missing on the left side. Left it on the bench outside the physics lab during the practical and it was gone after lunch.",
      secret: "There is a red ink mark on the left cuff.",
      location: "Physics lab bench, first floor",
      day: 4,
      status: "active",
      reporter: "ananya@college.edu",
    },
    {
      type: "Found",
      title: "Set of three keys with a blue tag",
      category: "Keys & Personal",
      description:
        "Three keys on a steel ring with a blue plastic tag. Found on the ground near the bike parking area behind the gym. Handed to the security desk.",
      secret: "The blue tag has a faded white number 14 written on it.",
      location: "Bike parking, behind the gym",
      day: 5,
      status: "active",
      reporter: "rahul@college.edu",
    },
    {
      type: "Found",
      title: "Spiral notebook — Organic Chemistry notes",
      category: "Books & Stationery",
      description:
        "Classmate spiral notebook with handwritten organic chemistry notes and a few loose graph sheets inside. Found in the chemistry lecture hall after the 11 am lecture.",
      secret: "First page has the name 'N. Kulkarni' in the top right corner.",
      location: "Chemistry lecture hall 2",
      day: 6,
      status: "pending",
      reporter: "priya@college.edu",
    },
    {
      type: "Lost",
      title: "White wired earphones in a small pouch",
      category: "Electronics",
      description:
        "Boat wired earphones in a beige drawstring pouch, with a small knot in the wire near the jack. Lost during the sports day practice on the main ground.",
      secret: "The left earbud has a tiny scratch on the mesh.",
      location: "Main ground, near the north stand",
      day: 7,
      status: "active",
      reporter: "sara@college.edu",
    },
    {
      type: "Found",
      title: "Prescription glasses in a brown case",
      category: "Keys & Personal",
      description:
        "Thin metal-frame glasses in a brown hard case, found on a table in the canteen. Kept with the canteen counter staff. Please describe the frame and prescription if this is yours.",
      secret: "Left arm of the frame is slightly bent, case has a pharmacy sticker.",
      location: "Canteen, table near the window",
      day: 9,
      status: "recovered",
      reporter: "aman@college.edu",
    },
    {
      type: "Lost",
      title: "Navy blue backpack with a laptop sleeve",
      category: "Wallets & Bags",
      description:
        "Skybags backpack, navy blue, with a padded laptop sleeve and a broken left zip pull. Contains a maths textbook and a transparent geometry box. Last seen in the reading room.",
      secret: "There is a luggage tag with my initials A.D. inside the front pocket.",
      location: "Library reading room, ground floor",
      day: 12,
      status: "active",
      reporter: "ananya@college.edu",
    },
  ];

  transaction(() => {
    for (const entry of seedItems) {
      const id = newId();
      const createdAt = daysAgo(entry.day);
      execute(
        `INSERT INTO items
          (id, type, title, category, description, secret_detail, location, occurred_on,
           status, reporter_id, image_path, created_at, updated_at, recovered_at, reviewed_at, reviewed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?)`,
        [
          id,
          entry.type,
          entry.title,
          entry.category,
          entry.description,
          entry.secret,
          entry.location,
          dateAgo(entry.day),
          entry.status,
          uid(entry.reporter),
          createdAt,
          createdAt,
          entry.status === "recovered" ? daysAgo(Math.max(0, entry.day - 1)) : null,
          entry.status === "pending" ? null : createdAt,
          entry.status === "pending" ? null : (uid(adminEmail)),
        ],
      );
    }

    // One pending claim and one example flag so the admin queues are not empty.
    const bottle = queryOne<{ id: string }>(
      "SELECT id FROM items WHERE title LIKE 'Blue Milton%' LIMIT 1",
    );
    if (bottle) {
      execute(
        `INSERT INTO claims (id, item_id, claimant_id, message, proof, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
        [
          newId(),
          bottle.id,
          uid("ananya@college.edu"),
          "I think this is my bottle — I left it in the reading room on Tuesday afternoon after the second lecture.",
          "There is a dent near the base and my hostel sticker on the back.",
          daysAgo(1),
        ],
      );
    }

    const earphones = queryOne<{ id: string }>(
      "SELECT id FROM items WHERE title LIKE 'White wired earphones%' LIMIT 1",
    );
    if (earphones) {
      execute(
        `INSERT INTO flags (id, item_id, reporter_id, reason, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?)`,
        [
          newId(),
          earphones.id,
          uid("rahul@college.edu"),
          "Other concern",
          "The description mentions a scratch that is not visible in any photo. Could be a fake claim trap.",
          daysAgo(1),
        ],
      );
    }

    execute(
      `INSERT INTO audit_log (actor_id, action, target_type, target_id, meta, created_at)
       VALUES (?, 'seed.demo_data', 'system', '', 'Demo dataset created', ?)`,
      [uid(adminEmail), nowIso()],
    );
  });

  console.log(`· ${seedItems.length} demo items created`);
} else {
  console.log(`· ${itemCount} items already present — demo items skipped`);
}
const adminRow = queryOne<{ email: string }>("SELECT email FROM users WHERE role = 'admin' LIMIT 1");

console.log("\n──────────────────────────────────────────────");
console.log(" Admin account");
console.log(`   email:    ${adminRow?.email ?? adminEmail}`);
if (createdAdmin) {
  console.log(`   password: ${adminPassword}`);
  console.log("   (change this after signing in)");
} else {
  console.log("   password: unchanged");
}
console.log("\n Demo students (password: Student@2026)");
if (SEED_DEMO) {
  for (const user of users.filter((entry) => entry.role === "student")) {
    console.log(`   ${user.email}`);
  }
} else {
  console.log("   skipped (SEED_DEMO_DATA=false)");
}
console.log("──────────────────────────────────────────────\n");


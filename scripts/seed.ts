/**
 * Seeds a realistic demo dataset and the bootstrap administrator account into Supabase PostgreSQL.
 *
 *   npm run seed            # add missing demo data, keep existing rows
 *   npm run seed -- --reset # wipe the database first (requires ALLOW_DB_RESET=true)
 *
 * Run with:  npx tsx scripts/seed.ts [--reset]
 */
import { randomBytes } from "node:crypto";
import { escapeLike, getSupabaseAdmin, newId, nowIso, STORAGE_BUCKET } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const RESET = process.argv.includes("--reset");
const SEED_DEMO = process.env.SEED_DEMO_DATA !== "false";

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 864e5).toISOString();
}

function dateAgo(days: number): string {
  return daysAgo(days).slice(0, 10);
}

async function ensureStorageBucket() {
  const db = getSupabaseAdmin();
  const { data: buckets, error } = await db.storage.listBuckets();
  if (error) {
    throw new Error(`Could not list Supabase Storage buckets: ${error.message}`);
  }
  const exists = (buckets ?? []).some((b) => b.name === STORAGE_BUCKET || b.id === STORAGE_BUCKET);
  if (!exists) {
    const { error: createErr } = await db.storage.createBucket(STORAGE_BUCKET, {
      public: false,
      fileSizeLimit: 4 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    });
    if (createErr) {
      throw new Error(`Could not create storage bucket "${STORAGE_BUCKET}": ${createErr.message}`);
    }
    console.log(`· created storage bucket "${STORAGE_BUCKET}"`);
  }
}

async function resetDatabase() {
  const db = getSupabaseAdmin();
  for (const table of ["claims", "flags", "items", "sessions", "users"]) {
    const { error } = await db.from(table).delete().neq("id", "");
    if (error) throw new Error(`Failed clearing ${table}: ${error.message}`);
  }
  const { error: auditError } = await db.from("audit_log").delete().gte("id", 0);
  if (auditError) throw new Error(`Failed clearing audit_log: ${auditError.message}`);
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

async function main() {
  const db = getSupabaseAdmin();

  // Verify modern schema exists before seeding.
  const { status: schemaStatus, error: schemaError } = await db
    .from("users")
    .select("id")
    .limit(1);
  if (schemaError || schemaStatus >= 400) {
    throw new Error(
      `Database tables not found or unreachable (${schemaError?.message ?? `HTTP ${schemaStatus}`}). Run supabase/migrations/001_initial_schema.sql first.`,
    );
  }

  await ensureStorageBucket();

  if (RESET) {
    if (process.env.ALLOW_DB_RESET !== "true") {
      console.error("Refusing to reset: set ALLOW_DB_RESET=true for this command.");
      process.exit(1);
    }
    await resetDatabase();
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

  for (const user of seedUsers) {
    const { data: existing, error: findErr } = await db
      .from("users")
      .select("id")
      .ilike("email", escapeLike(user.email))
      .maybeSingle<{ id: string }>();

    if (findErr) throw new Error(`Failed checking user ${user.email}: ${findErr.message}`);
    if (existing) {
      userIds.set(user.email, existing.id);
      continue;
    }

    const id = newId();
    const { error: insertErr } = await db.from("users").insert({
      id,
      name: user.name,
      email: user.email,
      password_hash: hashPassword(user.password),
      role: user.role,
      status: "active",
      department: user.department,
      phone: user.phone,
      created_at: daysAgo(120),
    });
    if (insertErr) throw new Error(`Failed inserting user ${user.email}: ${insertErr.message}`);

    userIds.set(user.email, id);
    if (user.role === "admin") createdAdmin = true;
  }

  const uid = (email: string): string => {
    const id = userIds.get(email);
    if (!id) throw new Error(`Seed user missing: ${email}`);
    return id;
  };

  // Preserve any rows from the legacy prototype `items_legacy` table (idempotent).
  const legacyRes = await db.from("items_legacy").select("*").order("id", { ascending: true });
  if (!legacyRes.error && legacyRes.data && legacyRes.data.length > 0) {
    const mapCategory = (raw: string): string => {
      if (raw === "Wallets/Bags") return "Wallets & Bags";
      if (raw === "ID/Documents") return "ID & Documents";
      if (raw === "Personal") return "Keys & Personal";
      if (raw === "Books") return "Books & Stationery";
      if (raw === "Clothing") return "Clothing & Accessories";
      if (raw === "Electronics") return "Electronics";
      return "Other";
    };

    let imported = 0;
    for (const row of legacyRes.data as {
      id: number;
      type: "Lost" | "Found";
      name: string;
      category: string;
      description: string;
      date: string;
      location: string;
      contact_name: string;
      contact_number: string;
      image_url: string;
      status: string;
      created_at: string;
    }[]) {
      const legacyId = `legacy_${row.id}`;
      const { data: exists } = await db
        .from("items")
        .select("id")
        .eq("id", legacyId)
        .maybeSingle<{ id: string }>();
      if (exists) continue;

      const createdAt = row.created_at || nowIso();
      const status = row.status === "Resolved" ? "recovered" : "active";
      const { error: importErr } = await db.from("items").insert({
        id: legacyId,
        type: row.type === "Found" ? "Found" : "Lost",
        title: (row.name || "Untitled item").slice(0, 90),
        category: mapCategory(row.category),
        description:
          row.description && row.description.length >= 20
            ? row.description.slice(0, 1200)
            : `${row.description || row.name} (Migrated from previous portal)`.slice(0, 1200),
        secret_detail: "",
        location: (row.location || "Campus").slice(0, 120),
        occurred_on: String(row.date || createdAt).slice(0, 10),
        status,
        reporter_id: uid(adminEmail),
        image_path: "",
        moderation_note: `Migrated from legacy portal (${row.contact_name || "unknown"})`,
        reviewed_by: uid(adminEmail),
        reviewed_at: createdAt,
        created_at: createdAt,
        updated_at: createdAt,
        recovered_at: status === "recovered" ? createdAt : null,
      });
      if (!importErr) imported += 1;
    }
    if (imported > 0) {
      console.log(`· imported ${imported} legacy item(s) from items_legacy`);
    }
  }

  const { count: itemCount, error: countErr } = await db
    .from("items")
    .select("id", { count: "exact", head: true });
  if (countErr) throw new Error(`Failed counting items: ${countErr.message}`);

  if (!SEED_DEMO) {
    console.log("· demo data disabled (SEED_DEMO_DATA=false) — administrator only");
  } else if ((itemCount ?? 0) === 0) {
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

    const rows = seedItems.map((entry) => {
      const createdAt = daysAgo(entry.day);
      return {
        id: newId(),
        type: entry.type,
        title: entry.title,
        category: entry.category,
        description: entry.description,
        secret_detail: entry.secret,
        location: entry.location,
        occurred_on: dateAgo(entry.day),
        status: entry.status,
        reporter_id: uid(entry.reporter),
        image_path: "",
        created_at: createdAt,
        updated_at: createdAt,
        recovered_at: entry.status === "recovered" ? daysAgo(Math.max(0, entry.day - 1)) : null,
        reviewed_at: entry.status === "pending" ? null : createdAt,
        reviewed_by: entry.status === "pending" ? null : uid(adminEmail),
      };
    });

    const { error: itemsErr } = await db.from("items").insert(rows);
    if (itemsErr) throw new Error(`Failed inserting seed items: ${itemsErr.message}`);

    const bottle = rows.find((item) => item.title.startsWith("Blue Milton"));
    if (bottle) {
      const { error: claimErr } = await db.from("claims").insert({
        id: newId(),
        item_id: bottle.id,
        claimant_id: uid("ananya@college.edu"),
        message:
          "I think this is my bottle — I left it in the reading room on Tuesday afternoon after the second lecture.",
        proof: "There is a dent near the base and my hostel sticker on the back.",
        status: "pending",
        created_at: daysAgo(1),
      });
      if (claimErr) throw new Error(`Failed inserting seed claim: ${claimErr.message}`);
    }

    const earphones = rows.find((item) => item.title.startsWith("White wired earphones"));
    if (earphones) {
      const { error: flagErr } = await db.from("flags").insert({
        id: newId(),
        item_id: earphones.id,
        reporter_id: uid("rahul@college.edu"),
        reason: "Other concern",
        note: "The description mentions a scratch that is not visible in any photo. Could be a fake claim trap.",
        status: "open",
        created_at: daysAgo(1),
      });
      if (flagErr) throw new Error(`Failed inserting seed flag: ${flagErr.message}`);
    }

    await db.from("audit_log").insert({
      actor_id: uid(adminEmail),
      action: "seed.demo_data",
      target_type: "system",
      target_id: "",
      meta: "Demo dataset created",
      created_at: nowIso(),
    });

    console.log(`· ${seedItems.length} demo items created`);
  } else {
    console.log(`· ${itemCount} items already present — demo items skipped`);
  }

  const { data: adminRow } = await db
    .from("users")
    .select("email")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle<{ email: string }>();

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
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});

-- SeeKids Cantine Scolaire Schema Migration
-- Compatible with Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS "CantineMenu" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "schoolId" TEXT NOT NULL,
    "date" TEXT NOT NULL, -- Format YYYY-MM-DD
    "title" TEXT NOT NULL,
    "description" TEXT,
    "cutoffTime" TEXT NOT NULL DEFAULT '09:00',
    "isPublished" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CantineMenu_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CantineMenu_schoolId_date_key" ON "CantineMenu"("schoolId", "date");
CREATE INDEX IF NOT EXISTS "CantineMenu_schoolId_idx" ON "CantineMenu"("schoolId");
CREATE INDEX IF NOT EXISTS "CantineMenu_date_idx" ON "CantineMenu"("date");

CREATE TABLE IF NOT EXISTS "CantineMenuItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "menuId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "category" TEXT NOT NULL, -- ENTREE | PLAT | ACCOMPAGNEMENT | DESSERT | BOISSON
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" REAL NOT NULL DEFAULT 0,
    "calories" INTEGER,
    "allergens" TEXT NOT NULL DEFAULT '[]', -- JSON array
    "tags" TEXT NOT NULL DEFAULT '[]', -- JSON array
    "imageEmoji" TEXT DEFAULT '🍽️',
    "isAvailable" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CantineMenuItem_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "CantineMenu" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CantineMenuItem_menuId_idx" ON "CantineMenuItem"("menuId");
CREATE INDEX IF NOT EXISTS "CantineMenuItem_schoolId_idx" ON "CantineMenuItem"("schoolId");

CREATE TABLE IF NOT EXISTS "CantineOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "schoolId" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "date" TEXT NOT NULL, -- Format YYYY-MM-DD
    "studentId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "classeId" TEXT,
    "studentNom" TEXT,
    "studentPrenom" TEXT,
    "classeLabel" TEXT,
    "parentNom" TEXT,
    "parentPrenom" TEXT,
    "parentTelephone" TEXT,
    "entreeId" TEXT,
    "platId" TEXT,
    "accompagnementId" TEXT,
    "dessertId" TEXT,
    "boissonId" TEXT,
    "selectedItemsJson" TEXT NOT NULL DEFAULT '[]', -- JSON snapshot of chosen items
    "totalPrice" REAL NOT NULL DEFAULT 0,
    "allergies" TEXT,
    "dietaryNote" TEXT,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED', -- CONFIRMED | PREPARED | SERVED | CANCELLED
    "paymentStatus" TEXT NOT NULL DEFAULT 'NON_PAYE', -- NON_PAYE | PAYE
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CantineOrder_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CantineOrder_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CantineOrder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AppUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CantineOrder_schoolId_studentId_date_key" ON "CantineOrder"("schoolId", "studentId", "date");
CREATE INDEX IF NOT EXISTS "CantineOrder_schoolId_date_idx" ON "CantineOrder"("schoolId", "date");
CREATE INDEX IF NOT EXISTS "CantineOrder_parentId_idx" ON "CantineOrder"("parentId");
CREATE INDEX IF NOT EXISTS "CantineOrder_studentId_idx" ON "CantineOrder"("studentId");
CREATE INDEX IF NOT EXISTS "CantineOrder_classeId_idx" ON "CantineOrder"("classeId");

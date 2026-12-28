ALTER TABLE "MemberReferral"
ADD COLUMN "address" TEXT,
ADD COLUMN "dateOfBirth" TIMESTAMP(3),
ADD COLUMN "aadhaarNumber" TEXT,
ADD COLUMN "panNumber" TEXT,
ADD COLUMN "nomineeName" TEXT,
ADD COLUMN "relationship" "Relationship",
ADD COLUMN "profilePhotoKey" TEXT;

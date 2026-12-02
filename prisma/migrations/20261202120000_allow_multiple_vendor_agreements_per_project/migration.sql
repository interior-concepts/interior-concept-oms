-- Allow the same vendor to be assigned to the same project multiple times,
-- e.g. for different work scopes. Drop the old one-vendor-per-project rule.
DROP INDEX IF EXISTS "VendorAgreement_vendorId_leadId_key";

-- Keep lookups by vendor + project fast now that duplicates are allowed.
CREATE INDEX IF NOT EXISTS "VendorAgreement_vendorId_leadId_idx" ON "VendorAgreement"("vendorId", "leadId");

import { sql } from "../lib/db";
import { MAPPABLE_INTEREST_DOMAINS, type MappableInterestDomain } from "../constants/enquiry";

const ALLOWED_SET = new Set<string>(MAPPABLE_INTEREST_DOMAINS);

export async function getProgramEnquiryDomains(
  programId: string
): Promise<MappableInterestDomain[]> {
  const rows = await sql`
    SELECT domain_key
    FROM program_enquiry_domains
    WHERE program_id = ${programId}::uuid
    ORDER BY domain_key ASC
  `;
  return Array.from(
    new Set(
      rows
        .map((r) => {
          const raw = String(r.domain_key);
          return raw === "python-full-stack" ? "full-stack" : raw;
        })
        .filter((k): k is MappableInterestDomain => ALLOWED_SET.has(k))
    )
  ).sort();
}

export async function setProgramEnquiryDomains(
  programId: string,
  domainKeys: MappableInterestDomain[]
): Promise<MappableInterestDomain[] | null> {
  const progRows = await sql`
    SELECT id FROM programs WHERE id = ${programId}::uuid LIMIT 1
  `;
  if (!progRows[0]) return null;

  const uniqueKeys = Array.from(
    new Set(domainKeys.filter((k) => ALLOWED_SET.has(k)))
  ).sort();

  // Single-statement atomic replacement via writable CTE (works over Neon HTTP without splitting DELETE/INSERT).
  await sql`
    WITH deleted AS (
      DELETE FROM program_enquiry_domains
      WHERE program_id = ${programId}::uuid
    )
    INSERT INTO program_enquiry_domains (program_id, domain_key)
    SELECT ${programId}::uuid, d
    FROM UNNEST(${uniqueKeys}::text[]) AS d
    ON CONFLICT (program_id, domain_key) DO NOTHING
  `;

  return uniqueKeys;
}

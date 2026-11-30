import { BRANCHES, type BranchCode } from "./crm";

export function altegioBranchChoices(codes: readonly string[], primary: string | null): BranchCode[] {
  const selected = primary ? [primary, ...codes] : [...codes];
  return [...new Set(selected)].filter((code): code is BranchCode => BRANCHES.some(b => b.code === code));
}

export function toggleAltegioBranch(codes: readonly string[], primary: string | null, code: BranchCode) {
  const current = altegioBranchChoices(codes, primary);
  const branch_codes = current.includes(code) ? current.filter(c => c !== code) : [...current, code];
  return { branch_codes, branch_code: primary && branch_codes.includes(primary as BranchCode) ? primary : branch_codes[0] ?? null };
}
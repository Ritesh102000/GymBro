const email = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const phone = /(?:\+?\d[\s().-]*){8,15}/;
const url = /\b(?:https?:\/\/|www\.)\S+/i;

export type ContactPolicyResult = { allowed: true } | { allowed: false; category: string };

export function evaluateContactPolicy(text: string): ContactPolicyResult {
  if (email.test(text)) return { allowed: false, category: 'email' };
  if (phone.test(text)) return { allowed: false, category: 'phone' };
  if (url.test(text)) return { allowed: false, category: 'url' };
  return { allowed: true };
}

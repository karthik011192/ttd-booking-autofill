// Checks saved details for slips that TTD's form would reject. Used by the copy panel; nothing leaves the browser.

// Aadhaar numbers end in a Verhoeff check digit, which catches most typing mistakes.
function ttdAadhaarOk(number) {
  const d = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],
    [5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const p = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
    [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  if (!/^\d{12}$/.test(number)) return false;
  return [...number].reverse().reduce((c, n, i) => d[c][p[i % 8][+n]], 0) === 0;
}

function ttdCheckDetails(pilgrims, contact) {
  const problems = [];
  const idOwner = new Map();
  pilgrims.forEach((p, i) => {
    const say = (text) => problems.push(`Pilgrim ${i + 1}: ${text}`);
    const age = String(p.age ?? "").trim();
    const id = String(p.idNumber ?? "").trim();
    if (!/^[a-zA-Z ]+$/.test(p.name)) say("use only English letters and spaces in the name.");
    if (!age) say("age is missing.");
    else if (!/^\d{1,3}$/.test(age) || +age < 1 || +age > 120) say("age should be a whole number from 1 to 120.");
    if (!id) say("ID number is missing.");
    else if (/aadh/i.test(p.idType || "")) {
      if (!/^\d{12}$/.test(id)) say("Aadhaar should be 12 digits with no spaces.");
      else if (!ttdAadhaarOk(id)) say("Aadhaar number looks mistyped. Check it against the card.");
    } else if (/passport/i.test(p.idType || "") && !/^[a-z0-9]{6,12}$/i.test(id)) {
      say("passport number should be letters and digits only.");
    }
    const key = id.toUpperCase();
    if (key && idOwner.has(key)) say(`has the same ID number as pilgrim ${idOwner.get(key)}.`);
    else if (key) idOwner.set(key, i + 1);
  });
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) problems.push("Email address doesn't look right.");
  if (contact.mobile && /^india$/i.test(contact.country || "India") && !/^\d{10}$/.test(contact.mobile)) problems.push("Mobile should be 10 digits.");
  if (contact.pincode && /^india$/i.test(contact.country || "India") && !/^\d{6}$/.test(contact.pincode)) problems.push("Pincode should be 6 digits.");
  return problems;
}

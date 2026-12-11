import { E } from "./lib.mjs";
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL", m)); };
let id = 0;
const P = (pos, r, o) => ({ id: "p" + ++id, name: "J" + id, position: pos, rating: r, owner_id: o, injured: 0, ratings: null });
const squad = (o, ra) => [P("GK", ra), P("GK", 3), ...[0,1,2,3,4].map(() => P("DEF", ra)), ...[0,1,2,3,4].map(() => P("MID", ra)), ...[0,1,2,3,4].map(() => P("ATT", ra))].map((p) => ({ ...p, owner_id: o }));
const A = "A", B = "b07a1e00-0000-4000-8000-000000000001";
const gps = [{ user_id: A, budget: 100, club_name: "A", ready: false }, { user_id: B, budget: 100, club_name: "B", ready: false }];
const game = (lv) => ({ id: "g1", season: 1, phase: "mercato", settings: { ai: lv }, state: { loans: [], mini: { offers: [] }, loanReqs: [] } });
// 1. règle d'acceptation sur 600 offres aléatoires
let acc = 0, refTooGood = 0, refBad = 0;
for (let n = 0; n < 600; n++) {
  const lv = ["weak", "medium", "strong", "legend"][n % 4];
  const rA = squad(A, 4 + (n % 4)), rB = squad(B, 4 + ((n >> 2) % 4)), pl = [...rA, ...rB];
  const give = rA.filter(() => Math.random() < 0.15).slice(0, 2).map((p) => p.id), want = rB.filter(() => Math.random() < 0.15).slice(0, 2).map((p) => p.id);
  const gm = Math.random() < 0.5 ? Math.floor(Math.random() * 40) : 0, wm = gm ? 0 : Math.floor(Math.random() * 40);
  if (!give.length && !gm || !want.length && !wm) continue;
  const o = { id: "o" + n, from: A, to: B, give: { pids: give, money: gm }, want: { pids: want, money: wm } };
  const ev = E.evalOffer(game(lv), o, B, gps, pl);
  if (ev.ok) { acc++; ok(ev.gMe >= ev.gThem && ev.gMe >= 1, "accepté alors que l'autre y gagne plus ou gain nul " + JSON.stringify(ev)); }
  else if (ev.gMe !== undefined && ev.gMe >= 1 && ev.gMe < ev.gThem) { refTooGood++; ok(ev.why === "trop favorable à l'autre", "motif"); }
  else refBad++;
}
console.log("offres: acceptées", acc, "refusées (trop favorable à l'autre malgré gain)", refTooGood, "refusées (sans intérêt/finances)", refBad);
ok(acc > 10 && refTooGood > 1 && refBad > 10, "les 3 cas doivent exister");
// 2. cas déterministe : l'IA a besoin d'un attaquant, offre équilibrée
{
  const rB = squad(B, 5); rB.filter((p) => p.position === "ATT").forEach((p) => (p.rating = 3));
  const rA = squad(A, 5); const star = rA.find((p) => p.position === "ATT"); star.rating = 8;
  const pl = [...rA, ...rB];
  const mk = (money) => ({ id: "x" + money, from: A, to: B, give: { pids: [star.id], money: 0 }, want: { pids: [], money } });
  const lowP = E.evalOffer(game("legend"), mk(15), B, gps, pl), highP = E.evalOffer(game("legend"), mk(90), B, gps, pl);
  console.log("star 8 pour 15M ->", lowP.ok, Math.round(lowP.gMe), Math.round(lowP.gThem), "| pour 90M ->", highP.ok, highP.why);
  ok(lowP.gMe > 20, "le 8 pour 15M est très intéressant pour l'IA"); ok(lowP.ok === (lowP.gMe >= lowP.gThem), "mais refusé si l'autre y gagne plus : "+JSON.stringify(lowP));
  ok(highP.ok === false, "ne paie pas 90M un 8");
}
// 3. prêts : la règle est aussi respectée
{
  let a = 0, r = 0, tg = 0;
  for (let n = 0; n < 400; n++) {
    const lv = ["weak", "medium", "strong", "legend"][n % 4];
    const rA = squad(A, 4 + (n % 4)), rB = squad(B, 4 + ((n >> 2) % 4)), pl = [...rA, ...rB];
    const p = rA[2 + (n % 12)], kind = ["none", "option", "oblig"][n % 3], price = kind === "none" ? 0 : 10 + (n % 30);
    const g = game(lv);
    const rq = { id: "r" + n, from: A, owner: A, to: B, pid: p.id, kind, price };
    const ev = E.loanEval(g, rq, B, gps, pl);
    if (ev.ok) { a++; ok(ev.gMe >= ev.gThem && ev.gMe >= 1, "prêt accepté à tort"); } else { r++; if (ev.why === "trop favorable à l'autre") tg++; }
    const rq2 = { id: "q" + n, from: B, owner: A, to: A, pid: p.id, kind, price };
    const ev2 = E.loanEval(g, rq2, A, gps.map((x) => ({ ...x, budget: 200 })), pl.map((x) => x));
    ok(!ev2.ok || ev2.gMe >= ev2.gThem, "prêt (prêteur) incohérent");
  }
  console.log("prêts: acceptés", a, "refusés", r, "dont trop favorable à l'autre", tg);
  ok(a > 5 && r > 5, "acceptation et refus de prêts");
}
// 4. un joueur prêté / quota
{
  const rA = squad(A, 6), rB = squad(B, 6), pl = [...rA, ...rB], g = game("legend");
  const rq = { id: "z", from: A, owner: A, to: B, pid: rA[3].id, kind: "none", price: 0 };
  g.state.loanStats = { season: 1, lent: {}, bor: { [B]: 3 } };
  let ev = E.loanEval(g, rq, B, gps, pl);
  ok(!ev.ok && /quota/.test(ev.why), "quota : l'emprunteur a déjà reçu 3 joueurs");
  g.state.loanStats = { season: 1, lent: { [A]: 3 }, bor: {} };
  ev = E.loanEval(g, rq, B, gps, pl);
  ok(!ev.ok && /quota/.test(ev.why), "quota : le prêteur a déjà prêté 3 joueurs");
  // les deux compteurs sont indépendants : 3 prêtés n'empêchent pas d'emprunter, et 3 empruntés n'empêchent pas de prêter
  g.state.loanStats = { season: 1, lent: { [B]: 3 }, bor: { [A]: 3 } };
  ev = E.loanEval(g, rq, B, gps, pl);
  ok(!/quota/.test(ev.why ?? ""), "quota : prêtés et empruntés comptés séparément");
}
console.log("tests unitaires: ok", pass, "ko", fail);

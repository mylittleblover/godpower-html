/* Target policy only: no mutation, effects, UI or ambient random generator. */
const ItemTargets = (() => {
  const randomKinds = Object.freeze(["randomOther", "randomUnfrozen", "blast"]);
  function randomCandidates(context, eligible) {
    const check =
      typeof eligible === "function"
        ? eligible
        : (g) => !!g && Number(g.score) >= 0;
    const validOthers = (context.others || []).filter(
      (g) => g && g.id !== context.group?.id && check(g),
    );
    if (validOthers.length < 6) return validOthers;
    const rankedEligible = (context.ranking || []).filter((g) => g && check(g));
    const bottomTwo = new Set(rankedEligible.slice(-2).map((g) => g.id));
    const filtered = validOthers.filter((g) => !bottomTwo.has(g.id));
    return filtered.length ? filtered : validOthers;
  }
  function select(kind, context, { random, eligible }) {
    if (randomKinds.includes(kind))
      context = { ...context, others: randomCandidates(context, eligible) };
    const randomOne = (pool) =>
      pool.length ? [pool[Math.floor(random() * pool.length)]] : [];
    const selectors = {
      self: (c) => [c.group],
      randomOther: (c) => randomOne(c.others),
      above: (c) => [c.ranking[c.position - 1]].filter(Boolean),
      below: (c) => [c.ranking[c.position + 1]].filter(Boolean),
      leader: (c) => (c.ranking[0]?.id !== c.group.id ? [c.ranking[0]] : []),
      adjacent: (c) =>
        [c.ranking[c.position - 1], c.ranking[c.position + 1]].filter(Boolean),
      aheadInclusive: (c) => c.ranking.slice(0, c.position + 1),
      behindInclusive: (c) => c.ranking.slice(c.position),
      allAhead: (c) => c.ranking.slice(0, c.position),
      threeAhead: (c) => {
        const jump = Math.max(1, Math.floor(c.ranking.length / 4));
        return [c.ranking[Math.max(0, c.position - jump)]].filter(Boolean);
      },
      randomAhead: (c) => {
        const pool = c.ranking
          .slice(0, c.position)
          .filter((g) => g && g.id !== c.group.id && eligible(g));
        const out = [];
        while (pool.length && out.length < 3) {
          const idx = Math.floor(random() * pool.length);
          out.push(pool.splice(idx, 1)[0]);
        }
        return out;
      },
      randomUnfrozen: (c) =>
        randomOne(
          c.others.filter(
            (t) =>
              !t.itemEffect?.iceLock &&
              !globalThis.CompetitionEffects?.has(t, "freeze"),
          ),
        ),
      blast: (c) => {
        const [center] = randomOne(c.others);
        if (!center) return [];
        const i = c.ranking.indexOf(center);
        return [c.ranking[i - 1], center, c.ranking[i + 1]].filter(
          (t) => t && t.id !== c.group.id && eligible(t),
        );
      },
    };
    const selector = selectors[kind];
    if (typeof selector !== "function" || !Object.hasOwn(selectors, kind))
      throw new Error("Unknown item target selector: " + kind);
    return selector(context);
  }
  return Object.freeze({ select, randomCandidates, randomKinds });
})();

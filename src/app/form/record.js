/* The answers of an interview, beside the case that was opened from them. They hold a name, a telephone number and what a person told in private, so this record stays in this window's memory alone. It is never saved, never part of a report or of an issue, and Court view does not show it. What went into the case itself (charges.mjs, caseOf) is kept the way the case is. They go with the case, with an erase and with the window. */
const kept = new Map();
/* x: { sections: what answers.mjs calls summary, orders: whether the form speaks of orders, notices or deadlines } */
export const keepInterview = (id, x) => void kept.set(id, x);
export const interviewOf = id => kept.get(id) || null;
export const dropInterview = id => kept.delete(id);
export const dropInterviews = () => kept.clear();
/* there(id): whether the case is still in this window. An interview goes with its own case and with no other. */
export const dropLost = there => [...kept.keys()].filter(id => !there(id)).forEach(dropInterview);

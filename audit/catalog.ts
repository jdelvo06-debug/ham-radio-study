// Compact offline scoring and navigation data. Prompts and drawings stay out of the shell.
import { writeFileSync } from "node:fs";
import { course, modules, tools } from "../app/course";
import pool from "../app/questions.json";
const catalog = {
  modules,
  tools,
  course: course.map(({ id, title, tool }) => ({ id, title, tool })),
  pool: pool.map(({ id, correctAnswer, ...row }) => ({
    id,
    correctAnswer,
    ...("withdrawn" in row && row.withdrawn ? { withdrawn: true } : {}),
  })),
};
writeFileSync("app/catalog.json", JSON.stringify(catalog) + "\n");

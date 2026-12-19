import pool from "./questions.json";
import { available } from "./model";
export const bank = Object.fromEntries(pool.map((q) => [q.id, q]));
export const questions = pool.filter((q) => available(q.id));

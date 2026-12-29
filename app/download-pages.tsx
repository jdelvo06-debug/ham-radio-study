"use client";
import { Dashboard, Course } from "./learn";
import { Practice } from "./practice";
import { Study, ExamView, Results } from "./study";
import { Resources, Settings } from "./info";
import { Cram } from "./cram";
import { Lesson } from "./lesson";
import { Labs } from "./labs";
import { course } from "./course";
import pool from "./questions.json";
import { plates } from "./illustrations";
import { paths, labs, sheets, flashcards } from "./paths";
export function DownloadPage({ path }: { path: string }) {
  const g = course.find((row) => paths.Lesson + row.id === path);
  if (g)
    return (
      <Lesson
        key={g.id}
        g={g}
        rows={pool.filter((q) => q.id.startsWith(g.id))}
        plate={plates[g.id]}
      />
    );
  if (labs.includes(path)) return <Labs />;
  if (sheets.includes(path))
    return <Cram questions={path === "/cram/questions" ? pool : undefined} />;
  switch (path) {
    case paths.Dashboard:
      return <Dashboard />;
    case paths.Course:
      return <Course />;
    case paths.Settings:
      return <Settings />;
    case paths.Resources:
      return <Resources />;
    case paths.Practice:
      return <Practice />;
    case paths.Study:
    case flashcards:
      return <Study />;
    case paths.Exam:
      return <ExamView />;
    case paths.Results:
      return <Results />;
    default:
      return <h1>Connect to open this page</h1>;
  }
}

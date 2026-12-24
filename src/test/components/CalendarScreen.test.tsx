import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { CalendarScreen } from "../../screens/CalendarScreen";
import { ToastProvider } from "../../components/ui/Toast";
import { db, resetDatabase } from "../../db/db";
import { todayKey } from "../../lib/dates";
import { createSession } from "../../services/sessions";

it("exibe o tempo realizado por sessão e mantém a previsão das sessões planejadas", async () => {
  await resetDatabase(db);
  const input = {
    date: todayKey(), disciplineId: "portugues", topicId: null,
    plannedStart: null, plannedMinutes: 60, notes: "",
  };
  const completed = await createSession({ ...input, objective: "Sessão cronometrada" });
  await db.sessions.update(completed.id, { status: "concluida", actualSeconds: 3032 });
  await createSession({ ...input, objective: "Sessão futura" });

  const user = userEvent.setup();
  render(<MemoryRouter><ToastProvider><CalendarScreen /></ToastProvider></MemoryRouter>);

  expect(screen.getAllByTitle("Tempo realizado")).toHaveLength(2);
  for (const duration of screen.getAllByTitle("Tempo realizado")) {
    expect(duration).toHaveTextContent("50min 32s");
  }
  for (const duration of screen.getAllByTitle("Duração planejada")) {
    expect(duration).toHaveTextContent("1h");
  }

  await user.click(screen.getByRole("button", { name: "Semanal" }));
  expect(screen.getByTitle("Tempo realizado")).toHaveTextContent("50min 32s");

  await user.click(screen.getByRole("button", { name: "Diária" }));
  expect(screen.getByText(/Realizado: 50min 32s/)).toBeInTheDocument();
});

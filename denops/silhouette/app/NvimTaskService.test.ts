import type { Denops } from "@denops/core/type";
import { assertEquals, assertExists } from "@std/assert";
import { DateTime } from "owlelia";
import { Repetition, RepetitionTask } from "silhouette-core";
import { AppHelper } from "../app-helper.ts";
import { NvimTaskRepository } from "../repository/NvimTaskRepository.ts";
import { NvimTaskService } from "./NvimTaskService.ts";

Deno.test("calcDatesInFuture reflects the reloaded holidays", async () => {
  const today = DateTime.today();
  const holiday = today.plusDays(1).toDate(today.plusDays(7)).find(
    (date) => !date.isSaturday && !date.isSunday,
  );
  assertExists(holiday);

  const appHelper = new AppHelper({} as Denops);
  const holidaysPath = "holidays.md";
  let content: string | undefined = holiday.displayDate;
  const loadFile = appHelper.loadFile.bind(appHelper);
  appHelper.existsFile = () => Promise.resolve(content !== undefined);
  appHelper.loadFile = (path) =>
    content === undefined ? loadFile(path) : Promise.resolve(content);
  const repository = new NvimTaskRepository(appHelper, "", holidaysPath);
  const service = new NvimTaskService(appHelper, repository);
  const task = RepetitionTask.of({
    name: "稼働日タスク",
    repetitions: [Repetition.workday],
  });
  const expectDateIncluded = async (expected: boolean) => {
    (await service.loadHolidays()).orThrow();
    const dates = service.calcDatesInFuture(task, 7);
    assertEquals(dates.some((date) => date.equals(holiday)), expected);
  };

  try {
    await expectDateIncluded(false);

    content = undefined;
    const [, error] = (await service.loadHolidays()).unwrap();
    assertEquals(error?.message, `The file is not found: ${holidaysPath}`);

    content = "";
    await expectDateIncluded(true);

    content = holiday.displayDate;
    await expectDateIncluded(false);

    content = undefined;
    service.setRepository(new NvimTaskRepository(appHelper, "", ""));
    await expectDateIncluded(true);
  } finally {
    DateTime.setHolidays();
  }
});

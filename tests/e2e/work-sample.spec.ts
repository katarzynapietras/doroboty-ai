import { expect, test, type Page } from "@playwright/test";
import { initialState, transition } from "../../src/features/prototype/model";
import { STORAGE_KEY } from "../../src/features/prototype/storage";
import { WORK_SAMPLE_JOB_ID } from "../../src/features/prototype/work-sample";

async function choose(page: Page, name: string) {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: `Wejdź jako ${name}`, exact: true }).click();
  await expect(page).toHaveURL(/#\/app(?:\/|$)/);
}

async function selectBackup(page: Page, state: object) {
  await page.getByLabel("Importuj plik scenariusza").setInputFiles({
    name: "scenariusz.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(state)),
  });
}

async function storedScenario(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
}

const solutionLabel = "Który ręczny krok usprawnisz i jak będzie działać automatyzacja?";
const decisionLabel = "Jak sprawdzisz dane i co zrobisz, gdy czegoś brakuje lub dane się różnią?";
const verificationLabel = "Jak zmierzysz efekt pilotażu i przekażesz rozwiązanie zespołowi?";

for (const width of [1280, 390]) {
  test(`candidate and employer complete Test 1 within the portal at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const autofill = page.getByRole("button", { name: "Wypełnij danymi syntetycznymi" });
    const taskTab = page.getByRole("tab", { name: "Zadanie praktyczne", exact: true });

    await choose(page, "Anna Kowalska");
    await page.goto("/#/oferty");
    await page.getByLabel("Szukaj ofert", { exact: true }).fill("AI Operations Specialist");
    await page.getByRole("button", { name: "Szukaj", exact: true }).click();
    await page.getByRole("link", { name: "AI Operations Specialist", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Zadanie praktyczne" })).toBeVisible();
    await page.getByRole("link", { name: "Aplikuj", exact: true }).click();
    await expect(autofill).toHaveCount(0);
    await page
      .getByLabel("Dlaczego pasujesz do tej roli?")
      .fill(
        "W projekcie zespołowym analizowałam ręczne etapy obsługi dokumentów i mierzyłam czas pracy.",
      );
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Wyślij aplikację", exact: true }).click();
    await page.getByRole("link", { name: "AI Operations Specialist", exact: true }).click();
    const candidateUrl = page.url();
    const applicationId = new URL(candidateUrl).hash.split("/").pop()!;
    const employerUrl = `/#/app/kandydaci/${applicationId}`;
    await expect(taskTab).toHaveCount(0);

    await choose(page, "Tomasz Zieliński");
    await page.goto(employerUrl);
    await expect(page.getByRole("heading", { name: "Nie znaleziono strony" })).toBeVisible();
    await choose(page, "Karolina Wiśniewska");
    await page.goto(employerUrl);
    const assign = page.getByRole("button", { name: "Zleć zadanie praktyczne" });
    await assign.press("Enter");
    await expect(assign).toHaveCount(0);
    await expect(
      page.locator("p[tabindex='-1']", { hasText: "Zadanie czeka na odpowiedź" }),
    ).toBeFocused();
    await expect(page.getByRole("heading", { name: "Następny krok" })).toHaveCount(0);

    await choose(page, "Marek Nowak");
    await page.goto(candidateUrl);
    await expect(page.getByRole("heading", { name: "Nie znaleziono strony" })).toBeVisible();
    await choose(page, "Anna Kowalska");
    await page.goto(candidateUrl);
    await page.getByRole("tab", { name: "CV", exact: true }).press("End");
    await expect(taskTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText(/Faktury w PDF trafiają na wspólną skrzynkę/)).toBeVisible();
    await page.getByText("Przykładowe wiadomości z fikcyjnymi danymi", { exact: true }).click();
    await expect(page.getByText(/FV-DEMO-016.+1 480 zł.+1 840 zł/)).toBeVisible();

    const solution = page.getByLabel(solutionLabel);
    const dataCheck = page.getByLabel(decisionLabel);
    const verification = page.getByLabel(verificationLabel);
    const submit = page.getByRole("button", { name: "Wyślij zadanie", exact: true });
    await expect(solution).toHaveValue("");
    await expect(solution).toHaveAccessibleDescription(/Wskaż jeden ręczny krok/);
    await expect(autofill).toHaveCount(0);
    await submit.press("Enter");
    await expect(solution).toBeFocused();
    await expect(solution).toHaveAttribute("aria-invalid", "true");
    const draft = "Najpierw ograniczę przepisywanie numerów faktur do arkusza.";
    await solution.fill(draft);
    await page.getByRole("button", { name: "Zapisz szkic zadania" }).click();
    await expect(page.getByText("Zapisano szkic zadania.")).toBeVisible();
    await page.reload();
    await taskTab.click();
    await expect(solution).toHaveValue(draft);
    await expect(dataCheck).toHaveValue("");
    await page.screenshot({ path: testInfo.outputPath("candidate.png"), fullPage: true });

    await choose(page, "Karolina Wiśniewska");
    await page.goto(employerUrl);
    await expect(page.getByText(draft, { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Oddane zadanie" })).toHaveCount(0);

    await choose(page, "Anna Kowalska");
    await page.goto(candidateUrl);
    await taskTab.click();
    const longAnswer = "Szczegółoweuzasadnieniedlasprawdzeniafakturprzedzapisaniemwarkuszu".repeat(
      12,
    );
    await dataCheck.fill(longAnswer);
    await verification.fill("Porównam czas obsługi i liczbę korekt przed pilotażem i po nim.");
    await submit.press("Enter");
    await expect(page.getByRole("heading", { name: "Zadanie oddane", exact: true })).toBeFocused();
    await expect(submit).toHaveCount(0);
    if (width === 390) {
      await page.setViewportSize({ width: 320, height: 780 });
      await expect(page.getByText(longAnswer, { exact: true })).toBeVisible();
      expect(
        await page
          .locator(".record-sheet")
          .evaluate((sheet) => sheet.scrollWidth <= sheet.clientWidth),
      ).toBe(true);
      await page.setViewportSize({ width, height: 900 });
    }

    await choose(page, "Karolina Wiśniewska");
    await page.goto(employerUrl);
    await expect(page.getByRole("heading", { name: "Oddane zadanie" })).toBeVisible();
    await expect(page.getByText(longAnswer, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kryteria oceny" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "CV", exact: true })).toBeVisible();
    const save = page.getByRole("button", { name: "Zapisz następny krok", exact: true });
    const decision = page.getByRole("combobox", { name: "Decyzja", exact: true });
    await save.press("Enter");
    await expect(decision).toBeFocused();
    await expect(decision).toHaveAttribute("aria-invalid", "true");
    await decision.click();
    await expect(page.getByRole("option")).toHaveText(["Zaproś na rozmowę", "Zakończ proces"]);
    await page.getByRole("option", { name: "Zaproś na rozmowę", exact: true }).click();
    const rationale = "Chcę omówić na rozmowie sprawdzenie danych faktury.";
    const note = "Zapytać o potwierdzanie kwot w załączniku.";
    await expect(autofill).toHaveCount(0);
    await expect(page.getByLabel("Uzasadnienie")).toHaveValue("");
    await page.getByLabel("Uzasadnienie").fill(rationale);
    await page.getByLabel("Prywatna notatka na rozmowę (opcjonalna)").fill(note);
    await page.screenshot({ path: testInfo.outputPath("employer.png"), fullPage: true });
    await save.press("Enter");
    await expect(page.getByRole("heading", { name: "Zapisany następny krok" })).toBeFocused();
    await expect(page.locator(".record-meta")).toContainText("Zaproszenie na rozmowę");
    await page.reload();
    await expect(page.getByRole("region", { name: "Zapisany następny krok" })).toContainText(note);
    await expect(page.getByRole("region", { name: "Historia procesu" })).toContainText(note);
    await page.getByRole("button", { name: "Pierwsza rozmowa odbyta", exact: true }).click();
    await page.getByRole("button", { name: "Kolejny etap", exact: true }).click();
    await expect(page.locator(".record-meta")).toContainText("Kolejny etap");

    await choose(page, "Anna Kowalska");
    await page.goto(candidateUrl);
    await expect(page.getByText(rationale, { exact: true })).toHaveCount(0);
    await expect(page.getByText(note, { exact: true })).toHaveCount(0);
    await expect(page.locator(".record-meta")).toContainText("Kolejny etap");
  });
}

test("settings restore an ordinary older Test 1 backup and protect it from a moderator import", async ({
  page,
}) => {
  const applicationId = "imported-work-sample";
  const date = "2026-12-01T10:00:00.000Z";
  const applied = transition(
    { ...initialState(), activePersonId: "candidate-anna" },
    {
      type: "submit",
      jobId: WORK_SAMPLE_JOB_ID,
      notes: "",
      generated: "",
      answer: "Mam doświadczenie w analizie obiegu dokumentów i testowaniu procesów.",
      consent: true,
    },
    date,
    applicationId,
  );
  const assigned = transition(
    { ...applied, activePersonId: "employer-brightlabs" },
    { type: "assign_work_sample", applicationId },
    date,
  );
  const backup = {
    ...transition(
      { ...assigned, activePersonId: "candidate-anna" },
      {
        type: "submit_work_sample",
        applicationId,
        fields: {
          solution: "Sprawdzę krok przepisywania numeru faktury.",
          decision: "Rozbieżności przekażę do ręcznej weryfikacji.",
          verification: "Porównam liczbę korekt.",
        },
      },
      date,
    ),
    activePersonId: "employer-brightlabs",
    scenario: "test-1",
  };
  await choose(page, "Marek Nowak");
  await page.goto("/#/app/settings");
  const before = await storedScenario(page);
  const confirm = page.getByRole("button", { name: "Importuj", exact: true });
  await selectBackup(page, backup);
  await expect(page.getByRole("alertdialog")).toBeVisible();
  expect(await storedScenario(page)).toBe(before);
  await confirm.click();
  await expect(page.getByText("Dane zostały zaimportowane.")).toBeVisible();
  const imported = JSON.parse((await storedScenario(page))!);
  expect(imported.activePersonId).toBe("employer-brightlabs");
  expect(imported).not.toHaveProperty("scenario");
  expect(
    imported.applications.find(({ id }: { id: string }) => id === applicationId).workSample,
  ).toMatchObject({ status: "submitted", response: { verification: "Porównam liczbę korekt." } });

  const ordinary = await storedScenario(page);
  await selectBackup(page, { ...backup, workSampleStudy: { phases: [] } });
  await confirm.click();
  await expect(page.getByRole("alert")).toContainText("Ten plik zawiera sesję moderatorską.");
  expect(await storedScenario(page)).toBe(ordinary);

  await page.goto(`/#/app/kandydaci/${applicationId}`);
  await expect(page.getByRole("heading", { name: "Oddane zadanie" })).toBeVisible();
  await page.getByRole("combobox", { name: "Decyzja", exact: true }).click();
  await page.getByRole("option", { name: "Zakończ proces", exact: true }).click();
  await page
    .getByLabel("Uzasadnienie")
    .fill("Potrzebuję więcej szczegółów o sposobie weryfikacji.");
  await page.getByRole("button", { name: "Zapisz następny krok", exact: true }).click();
  await expect(page.locator(".record-meta")).toContainText("Proces zakończony");
  await expect(page.getByRole("region", { name: "Historia procesu" })).toContainText(
    "Potrzebuję więcej szczegółów o sposobie weryfikacji.",
  );
});

test("the AIPH operator and unrelated offers retain their portal flows", async ({ page }) => {
  await choose(page, "Prowadzący");
  await expect(page).toHaveURL(/#\/app\/case$/);
  await expect(page.getByRole("link", { name: "Pobierz dane etapu początkowego" })).toHaveAttribute(
    "href",
    /baseline\.csv$/,
  );
  await choose(page, "Anna Kowalska");
  await page.goto("/#/oferty/ai-product-manager");
  await expect(page.getByRole("heading", { name: "Zadanie praktyczne" })).toHaveCount(0);
  await page.getByRole("link", { name: "Aplikuj", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Twoja aplikacja" })).toBeVisible();
});

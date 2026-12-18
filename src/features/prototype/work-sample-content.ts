import {
  LEGACY_WORK_SAMPLE_ID,
  ROUTING_WORK_SAMPLE_ID,
  WORK_SAMPLE_ID,
  type WorkSampleAnswer,
  type WorkSampleId,
} from "./work-sample";

const routingCase =
  "Klient nie może zalogować się do konta, a jednocześnie potrzebuje kopii opłaconej faktury.";
const routingExamples = [
  "Po zmianie telefonu klientka nie może zalogować się do konta. Zamówienia nadal są widoczne na starym urządzeniu.",
  "Klient prosi o korektę danych firmy na fakturze za marcowe zamówienie.",
  "Paczka jest oznaczona jako odebrana, ale klient jej nie otrzymał.",
];
const routingCriteria: [string, string][] = [
  [
    "Jaką decyzję kandydat podjął samodzielnie?",
    "Wskazuje własną regułę, pokazuje jej działanie na przykładzie i wyjaśnia wybór.",
  ],
  [
    "Jak obsłużył zgłoszenie z dwoma tematami?",
    "Pokazuje, co dzieje się z dostępem do konta i z fakturą, oraz kiedy sprawa trafia do człowieka.",
  ],
  [
    "Jak sprawdzi poprawność przypisania?",
    "Wskazuje punkt odniesienia, np. ręcznie oznaczone wiadomości, i mówi, jak wykryje błędne przypisania.",
  ],
];

type WorkSampleContent = {
  prompt: string;
  scenario?: string;
  contextLabel: string;
  examplesLabel: string;
  examples: string[];
  questions: WorkSampleAnswer;
  hints: WorkSampleAnswer;
  criteria: [string, string][];
};

export const workSampleContent: Record<WorkSampleId, WorkSampleContent> = {
  [LEGACY_WORK_SAMPLE_ID]: {
    prompt:
      "Na podstawie przykładowych zgłoszeń zaproponuj, jak AI może usprawnić ich kategoryzację. Opisz swoją decyzję i pokaż, jak sprawdzisz efekt.",
    contextLabel: "Polecenie i zgłoszenie",
    examplesLabel: "Przykładowe zgłoszenia",
    examples: [...routingExamples, routingCase],
    questions: {
      solution: "Proponowane rozwiązanie",
      decision: "Twoja decyzja",
      verification: "Jak sprawdzisz efekt?",
    },
    hints: {
      solution: "Opisz, gdzie trafią oba tematy zgłoszenia i kto przyjmie sprawę.",
      decision: "Wskaż regułę, którą wybierasz, oraz sposób obsługi brakujących danych.",
      verification: "Podaj, z czym porównasz wynik i jak zauważysz błędne przypisania.",
    },
    criteria: routingCriteria,
  },
  [ROUTING_WORK_SAMPLE_ID]: {
    prompt:
      "Pokaż, gdzie trafi podane zgłoszenie dotyczące logowania i faktury po sklasyfikowaniu przez AI. Opisz regułę, którą wybierasz, i wyjaśnij, jak sprawdzisz trafność przypisania.",
    scenario: routingCase,
    contextLabel: "Polecenie i zgłoszenie",
    examplesLabel: "Inne przykładowe zgłoszenia",
    examples: routingExamples,
    questions: {
      solution: "Gdzie trafi zgłoszenie?",
      decision: "Jaką regułę wybierasz i dlaczego?",
      verification: "Jak sprawdzisz trafność przypisania?",
    },
    hints: {
      solution: "Opisz, gdzie trafią oba tematy zgłoszenia i kto przyjmie sprawę.",
      decision: "Wskaż regułę, którą wybierasz, oraz sposób obsługi brakujących danych.",
      verification: "Podaj, z czym porównasz wynik i jak zauważysz błędne przypisania.",
    },
    criteria: routingCriteria,
  },
  [WORK_SAMPLE_ID]: {
    prompt:
      "Zaproponuj małą automatyzację dla zespołu finansów BrightLabs. Opisz, jak działałaby na poniższym przykładzie. Wystarczy opis rozwiązania.",
    scenario:
      "Faktury w PDF trafiają na wspólną skrzynkę. Pracownik finansów sprawdza załącznik i ręcznie przepisuje numer faktury, datę i kwotę brutto do arkusza. Zdarza się, że pliku brakuje lub kwota w wiadomości różni się od kwoty w dokumencie.",
    contextLabel: "Polecenie i opis procesu",
    examplesLabel: "Przykładowe wiadomości z fikcyjnymi danymi",
    examples: [
      "Poprawny załącznik: faktura FV-DEMO-014 z 8 grudnia 2026 r., kwota brutto 1 240 zł.",
      "Brak załącznika: nadawca pisze „Przesyłam fakturę FV-DEMO-015”, ale do wiadomości nic nie dołączył.",
      "Rozbieżność: dla FV-DEMO-016 wiadomość podaje 1 480 zł brutto, a faktura w załączniku 1 840 zł brutto.",
    ],
    questions: {
      solution: "Który ręczny krok usprawnisz i jak będzie działać automatyzacja?",
      decision: "Jak sprawdzisz dane i co zrobisz, gdy czegoś brakuje lub dane się różnią?",
      verification: "Jak zmierzysz efekt pilotażu i przekażesz rozwiązanie zespołowi?",
    },
    hints: {
      solution:
        "Wskaż jeden ręczny krok. Opisz dane wejściowe, wynik i rolę osoby zatwierdzającej.",
      decision: "Podaj źródło sprawdzenia danych i opisz, kto podejmie decyzję w razie wyjątku.",
      verification:
        "Wskaż, co porównasz przed zmianą i po niej oraz jak przekażesz instrukcję zespołowi.",
    },
    criteria: [
      [
        "Czy automatyzacja usprawnia konkretny krok?",
        "Wskazuje jeden ręczny krok i opisuje, skąd pochodzą dane, gdzie trafią i kiedy pracownik zatwierdzi wynik.",
      ],
      [
        "Czy wiadomo, jak sprawdzić dane i obsłużyć wyjątek?",
        "Wskazuje źródło sprawdzenia danych i opisuje ścieżkę ręczną dla brakującego pliku lub rozbieżności kwot.",
      ],
      [
        "Czy da się zmierzyć efekt i przekazać rozwiązanie zespołowi?",
        "Proponuje porównanie czasu i jakości przed zmianą i po niej oraz opisuje instrukcję, demonstrację i właściciela utrzymania.",
      ],
    ],
  },
};

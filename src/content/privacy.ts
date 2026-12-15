// Політика конфіденційності й тексти галочок форми (R1.5) — PL / UA / RU.
//
// ВЕРСІЇ: будь-яка зміна змісту → нова версія. Версія записується в кожне звернення
// (inquiries.privacy_notice_version) і в згоду (consents.text_version) — так видно,
// який текст бачила клієнтка. Старі версії не видаляємо з Git (історія = архів).
//
// ⚖️ Текст підготував Claude як робочу версію (рішення Євгена 14.12 і 15.12, розд. 7.5 закрито).
// Підстави обробки й передача поза ЄС (Telegram, Cloudflare) — уточнити з юристом при нагоді.

export const PRIVACY_NOTICE_VERSION = "2026-12-v1";
export const MARKETING_CONSENT_VERSION = "mkt-2026-12-v1";

export type PrivacyLocale = "pl" | "uk" | "ru";

type Section = { heading: string; paragraphs: string[] };

export type PrivacyContent = {
  title: string;
  updated: string;
  sections: Section[];
  /** Обов'язкова галочка у формі; {link} — посилання на політику */
  formCheckbox: string;
  formCheckboxLink: string;
  /** Необов'язкова галочка маркетингової згоди */
  marketingCheckbox: string;
  /** Коротка інформація під формою (ст. 13 RODO) */
  formNotice: string;
};

const CONTROLLER = {
  name: "Leo Luxe Iryna Protkina",
  address: "ul. Mikołaja Kopernika 62 lok. 2, 90-553 Łódź",
  nip: "9472014468",
  regon: "529555116",
  email: "protkinapl@gmail.com",
};

const C = CONTROLLER;

export const PRIVACY: Record<PrivacyLocale, PrivacyContent> = {
  pl: {
    title: "Polityka prywatności",
    updated: `Wersja ${PRIVACY_NOTICE_VERSION} · obowiązuje od 15.12.2026`,
    sections: [
      {
        heading: "1. Administrator danych",
        paragraphs: [
          `Administratorem Twoich danych osobowych jest Iryna Protkina, prowadząca działalność gospodarczą pod firmą ${C.name}, ${C.address}, NIP ${C.nip}, REGON ${C.regon} (dalej: „Leo Luxe”, „my”).`,
          `W sprawach danych osobowych napisz do nas: ${C.email}.`,
        ],
      },
      {
        heading: "2. Jakie dane zbieramy",
        paragraphs: [
          "Przez formularz zgłoszeniowy: imię, numer telefonu, wybraną usługę, preferowany termin, treść komentarza, opcjonalnie link do profilu Instagram, język strony, a także informację, skąd trafiłaś na stronę (parametry UTM).",
          "Prosimy nie wpisywać w komentarzu informacji o zdrowiu — omówimy je osobiście podczas konsultacji. Nie przechowujemy danych o stanie zdrowia.",
          "Dane techniczne (adres IP, typ przeglądarki) są używane wyłącznie do ochrony formularza przed spamem i nadużyciami i nie są łączone z Twoim zgłoszeniem.",
        ],
      },
      {
        heading: "3. Cele i podstawy przetwarzania",
        paragraphs: [
          "Odpowiedź na zgłoszenie, kontakt w sprawie terminu i zapis na zabieg — działania na Twoje żądanie przed zawarciem umowy (art. 6 ust. 1 lit. b RODO) oraz nasz prawnie uzasadniony interes polegający na udzieleniu odpowiedzi na zapytanie (art. 6 ust. 1 lit. f RODO).",
          "Realizacja wizyt, historia zabiegów i terminy korekty — wykonanie umowy (art. 6 ust. 1 lit. b RODO).",
          "Ochrona formularza przed spamem i ustalanie lub dochodzenie roszczeń — prawnie uzasadniony interes (art. 6 ust. 1 lit. f RODO).",
          "Informacje marketingowe (np. przypomnienia, oferty) — wyłącznie na podstawie Twojej odrębnej, dobrowolnej zgody (art. 6 ust. 1 lit. a RODO), którą możesz w każdej chwili wycofać.",
        ],
      },
      {
        heading: "4. Odbiorcy danych",
        paragraphs: [
          "Dane widzi tylko Iryna Protkina oraz osoba technicznie obsługująca system. Korzystamy z usług dostawców, którzy przetwarzają dane na nasze zlecenie:",
          "• Supabase (baza danych, serwery we Frankfurcie, UE); • Aruba (serwer aplikacji, Czechy, UE); • Cloudflare (ochrona formularza przed botami — Turnstile); • Telegram (powiadomienie Iryny o nowym zgłoszeniu, zawierające dane ze zgłoszenia); • Google (zaszyfrowane kopie zapasowe — Google nie ma dostępu do ich treści).",
        ],
      },
      {
        heading: "5. Przekazywanie danych poza EOG",
        paragraphs: [
          "Cloudflare, Google i Telegram mogą przetwarzać dane poza Europejskim Obszarem Gospodarczym. Odbywa się to na podstawie mechanizmów z rozdziału V RODO stosowanych przez tych dostawców (np. decyzja Komisji Europejskiej w sprawie EU-US Data Privacy Framework lub standardowe klauzule umowne). Możesz poprosić nas o informację o zastosowanych zabezpieczeniach.",
        ],
      },
      {
        heading: "6. Jak długo przechowujemy dane",
        paragraphs: [
          "Zgłoszenia, które nie zakończyły się zapisem — 24 miesiące od ostatniego kontaktu, następnie są automatycznie usuwane.",
          "Dane klientek, które korzystały z zabiegów — przez czas współpracy oraz okres przedawnienia ewentualnych roszczeń.",
          "Zgoda marketingowa — do jej wycofania. Kopie zapasowe — do 6 miesięcy; usunięte dane znikają z kopii po ich rotacji.",
        ],
      },
      {
        heading: "7. Twoje prawa",
        paragraphs: [
          "Masz prawo do dostępu do swoich danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia danych, sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie oraz do wycofania zgody w dowolnym momencie (bez wpływu na zgodność z prawem przetwarzania przed jej wycofaniem).",
          `Aby skorzystać z praw, napisz na ${C.email}. Masz też prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).`,
        ],
      },
      {
        heading: "8. Dobrowolność i decyzje automatyczne",
        paragraphs: [
          "Podanie danych jest dobrowolne, ale bez imienia i numeru telefonu nie możemy odpowiedzieć na zgłoszenie. Nie podejmujemy decyzji wyłącznie w sposób zautomatyzowany ani nie profilujemy klientek.",
        ],
      },
    ],
    formCheckbox: "Akceptuję zasady przetwarzania danych osobowych opisane w {link}.",
    formCheckboxLink: "Polityce prywatności",
    marketingCheckbox:
      "Chcę otrzymywać od Leo Luxe przypomnienia i informacje o ofertach (SMS, telefon, komunikatory). Zgoda jest dobrowolna i mogę ją wycofać w każdej chwili.",
    formNotice: `Administratorem danych jest ${C.name}, Łódź. Dane z formularza wykorzystujemy, aby odpowiedzieć na zgłoszenie i umówić wizytę. Szczegóły i Twoje prawa — w Polityce prywatności.`,
  },

  uk: {
    title: "Політика конфіденційності",
    updated: `Версія ${PRIVACY_NOTICE_VERSION} · діє з 15.12.2026`,
    sections: [
      {
        heading: "1. Адміністратор даних",
        paragraphs: [
          `Адміністратор ваших персональних даних — Ірина Проткіна, яка веде підприємницьку діяльність під назвою ${C.name}, ${C.address}, NIP ${C.nip}, REGON ${C.regon} (далі — «Leo Luxe», «ми»).`,
          `З питань персональних даних пишіть нам: ${C.email}.`,
        ],
      },
      {
        heading: "2. Які дані ми збираємо",
        paragraphs: [
          "Через форму заявки: ім'я, номер телефону, обрану послугу, бажаний час, коментар, за бажанням — посилання на профіль Instagram, мову сторінки, а також інформацію, звідки ви прийшли на сайт (параметри UTM).",
          "Будь ласка, не пишіть у коментарі інформацію про здоров'я — ми обговоримо її особисто на консультації. Дані про стан здоров'я ми не зберігаємо.",
          "Технічні дані (IP-адреса, тип браузера) використовуються лише для захисту форми від спаму й зловживань і не пов'язуються з вашою заявкою.",
        ],
      },
      {
        heading: "3. Мета й підстави обробки",
        paragraphs: [
          "Відповідь на заявку, зв'язок щодо часу й запис на процедуру — дії на ваш запит перед укладенням договору (ст. 6 ч. 1 п. b RODO/GDPR) і наш законний інтерес відповісти на звернення (ст. 6 ч. 1 п. f).",
          "Проведення візитів, історія процедур і строки корекції — виконання договору (ст. 6 ч. 1 п. b).",
          "Захист форми від спаму, встановлення чи захист претензій — законний інтерес (ст. 6 ч. 1 п. f).",
          "Маркетингова інформація (нагадування, пропозиції) — лише за вашою окремою добровільною згодою (ст. 6 ч. 1 п. a), яку можна відкликати будь-коли.",
        ],
      },
      {
        heading: "4. Одержувачі даних",
        paragraphs: [
          "Дані бачить лише Ірина Проткіна та особа, що технічно обслуговує систему. Ми користуємося послугами постачальників, які обробляють дані за нашим дорученням:",
          "• Supabase (база даних, сервери у Франкфурті, ЄС); • Aruba (сервер застосунку, Чехія, ЄС); • Cloudflare (захист форми від ботів — Turnstile); • Telegram (сповіщення Ірині про нову заявку з даними заявки); • Google (зашифровані резервні копії — Google не має доступу до їхнього змісту).",
        ],
      },
      {
        heading: "5. Передача даних за межі ЄЕЗ",
        paragraphs: [
          "Cloudflare, Google і Telegram можуть обробляти дані за межами Європейської економічної зони. Це відбувається на підставі механізмів розділу V GDPR, які застосовують ці постачальники (напр. рішення Єврокомісії щодо EU-US Data Privacy Framework або стандартні договірні положення). Ви можете попросити нас повідомити, які саме гарантії застосовано.",
        ],
      },
      {
        heading: "6. Як довго ми зберігаємо дані",
        paragraphs: [
          "Заявки, які не завершились записом, — 24 місяці від останнього контакту, після чого автоматично видаляються.",
          "Дані клієнток, які отримували процедури, — протягом співпраці та строку давності можливих претензій.",
          "Маркетингова згода — до її відкликання. Резервні копії — до 6 місяців; видалені дані зникають з копій після їх ротації.",
        ],
      },
      {
        heading: "7. Ваші права",
        paragraphs: [
          "Ви маєте право на доступ до своїх даних, їх виправлення, видалення, обмеження обробки, перенесення, заперечення проти обробки на підставі законного інтересу, а також право будь-коли відкликати згоду (це не впливає на законність обробки до відкликання).",
          `Щоб скористатися правами, напишіть на ${C.email}. Ви також маєте право подати скаргу до Prezes Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).`,
        ],
      },
      {
        heading: "8. Добровільність і автоматичні рішення",
        paragraphs: [
          "Надання даних добровільне, але без імені й телефону ми не зможемо відповісти на заявку. Ми не ухвалюємо рішень виключно автоматично й не профілюємо клієнток.",
        ],
      },
    ],
    formCheckbox: "Я погоджуюсь з правилами обробки персональних даних, описаними в {link}.",
    formCheckboxLink: "Політиці конфіденційності",
    marketingCheckbox:
      "Хочу отримувати від Leo Luxe нагадування й інформацію про пропозиції (SMS, дзвінок, месенджери). Згода добровільна, її можна відкликати будь-коли.",
    formNotice: `Адміністратор даних — ${C.name}, Лодзь. Дані з форми ми використовуємо, щоб відповісти на заявку й записати вас на візит. Подробиці й ваші права — у Політиці конфіденційності.`,
  },

  ru: {
    title: "Политика конфиденциальности",
    updated: `Версия ${PRIVACY_NOTICE_VERSION} · действует с 15.12.2026`,
    sections: [
      {
        heading: "1. Администратор данных",
        paragraphs: [
          `Администратор ваших персональных данных — Ирина Проткина, ведущая предпринимательскую деятельность под названием ${C.name}, ${C.address}, NIP ${C.nip}, REGON ${C.regon} (далее — «Leo Luxe», «мы»).`,
          `По вопросам персональных данных пишите нам: ${C.email}.`,
        ],
      },
      {
        heading: "2. Какие данные мы собираем",
        paragraphs: [
          "Через форму заявки: имя, номер телефона, выбранную услугу, желаемое время, комментарий, по желанию — ссылку на профиль Instagram, язык страницы, а также информацию, откуда вы пришли на сайт (параметры UTM).",
          "Пожалуйста, не пишите в комментарии информацию о здоровье — мы обсудим её лично на консультации. Данные о состоянии здоровья мы не храним.",
          "Технические данные (IP-адрес, тип браузера) используются только для защиты формы от спама и злоупотреблений и не связываются с вашей заявкой.",
        ],
      },
      {
        heading: "3. Цели и основания обработки",
        paragraphs: [
          "Ответ на заявку, связь по поводу времени и запись на процедуру — действия по вашему запросу до заключения договора (ст. 6 ч. 1 п. b RODO/GDPR) и наш законный интерес ответить на обращение (ст. 6 ч. 1 п. f).",
          "Проведение визитов, история процедур и сроки коррекции — исполнение договора (ст. 6 ч. 1 п. b).",
          "Защита формы от спама, установление или защита претензий — законный интерес (ст. 6 ч. 1 п. f).",
          "Маркетинговая информация (напоминания, предложения) — только по вашему отдельному добровольному согласию (ст. 6 ч. 1 п. a), которое можно отозвать в любой момент.",
        ],
      },
      {
        heading: "4. Получатели данных",
        paragraphs: [
          "Данные видит только Ирина Проткина и лицо, технически обслуживающее систему. Мы пользуемся услугами поставщиков, которые обрабатывают данные по нашему поручению:",
          "• Supabase (база данных, серверы во Франкфурте, ЕС); • Aruba (сервер приложения, Чехия, ЕС); • Cloudflare (защита формы от ботов — Turnstile); • Telegram (уведомление Ирине о новой заявке с данными заявки); • Google (зашифрованные резервные копии — Google не имеет доступа к их содержанию).",
        ],
      },
      {
        heading: "5. Передача данных за пределы ЕЭЗ",
        paragraphs: [
          "Cloudflare, Google и Telegram могут обрабатывать данные за пределами Европейской экономической зоны. Это происходит на основании механизмов главы V GDPR, применяемых этими поставщиками (например, решение Еврокомиссии о EU-US Data Privacy Framework или стандартные договорные положения). Вы можете попросить нас сообщить, какие именно гарантии применяются.",
        ],
      },
      {
        heading: "6. Как долго мы храним данные",
        paragraphs: [
          "Заявки, которые не завершились записью, — 24 месяца с последнего контакта, после чего автоматически удаляются.",
          "Данные клиенток, получавших процедуры, — в течение сотрудничества и срока давности возможных претензий.",
          "Маркетинговое согласие — до его отзыва. Резервные копии — до 6 месяцев; удалённые данные исчезают из копий после их ротации.",
        ],
      },
      {
        heading: "7. Ваши права",
        paragraphs: [
          "Вы имеете право на доступ к своим данным, их исправление, удаление, ограничение обработки, перенос, возражение против обработки на основании законного интереса, а также право в любой момент отозвать согласие (это не влияет на законность обработки до отзыва).",
          `Чтобы воспользоваться правами, напишите на ${C.email}. Вы также можете подать жалобу в Prezes Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).`,
        ],
      },
      {
        heading: "8. Добровольность и автоматические решения",
        paragraphs: [
          "Предоставление данных добровольно, но без имени и телефона мы не сможем ответить на заявку. Мы не принимаем решений исключительно автоматически и не профилируем клиенток.",
        ],
      },
    ],
    formCheckbox: "Я соглашаюсь с правилами обработки персональных данных, описанными в {link}.",
    formCheckboxLink: "Политике конфиденциальности",
    marketingCheckbox:
      "Хочу получать от Leo Luxe напоминания и информацию о предложениях (SMS, звонок, мессенджеры). Согласие добровольное, его можно отозвать в любой момент.",
    formNotice: `Администратор данных — ${C.name}, Лодзь. Данные из формы мы используем, чтобы ответить на заявку и записать вас на визит. Подробности и ваши права — в Политике конфиденциальности.`,
  },
};

import { toIsoDate } from '../shared/dates'
import { samplePdf } from './samplePdf'
import type {
  DemoApplication,
  DemoCompany,
  DemoContact,
  DemoDocument,
  DemoHistoryEntry,
  DemoState,
  DemoSummary,
} from './store'
import { SCHEMA_VERSION } from './store'

/*
 * Sample data for the demo: a job search in progress, with every phase represented. All dates are relative to the
 * day the demo is opened, so the dashboard always has something due, waiting or upcoming. Companies and people are
 * made up.
 */

type HistoryStep = [status: DemoHistoryEntry['status'], at: string, note?: string | null, contactIds?: number[]]

interface ApplicationSeed extends Omit<DemoApplication, 'id' | 'version' | 'createdAt' | 'updatedAt'> {
  history: HistoryStep[]
}

export function createSeed(today: Date): DemoState {
  let lastId = 0
  const id = () => ++lastId

  /** An instant `days` from today (negative: in the past) at a local time of day. */
  const at = (days: number, hour = 10, minute = 0) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, hour, minute).toISOString()
  /** A local date `days` from today. */
  const day = (days: number) =>
    toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days))

  // ---------------------------------------------------------------- companies

  const company = (name: string, industry: string, website: string, notes: string | null = null, days = -60) => {
    const created = at(days)
    const record: DemoCompany = { id: id(), name, industry, website, notes, createdAt: created, updatedAt: created }
    return record
  }

  const northwind = company('Northwind Labs', 'Fintech', 'https://northwind.example.com',
    'Product company, around 300 people. Hybrid in Warsaw, two office days a week.')
  const bluefin = company('Bluefin Analytics', 'Data & analytics', 'https://bluefin.example.com')
  const globex = company('Globex Software House', 'Software house', 'https://globex.example.com',
    'Projects for clients in Germany and the Nordics.')
  const vistula = company('Vistula Payments', 'Payments', 'https://vistula.example.com')
  const kestrel = company('Kestrel Cloud', 'Cloud infrastructure', 'https://kestrel.example.com')
  const amber = company('Amber Health Tech', 'Healthtech', 'https://amber.example.com',
    'Builds software for clinics; the CTO answered on LinkedIn within a day.')
  const tatra = company('Tatra Games', 'Game development', 'https://tatra.example.com')
  const companies = [northwind, bluefin, globex, vistula, kestrel, amber, tatra]

  // ---------------------------------------------------------------- contacts

  const contact = (
    companyId: number,
    firstName: string,
    lastName: string,
    position: string,
    extra: Partial<DemoContact> = {},
  ) => {
    const created = at(-30)
    const record: DemoContact = {
      id: id(),
      companyId,
      firstName,
      lastName,
      position,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
      phone: null,
      linkedinUrl: null,
      notes: null,
      createdAt: created,
      updatedAt: created,
      ...extra,
    }
    return record
  }

  const anna = contact(northwind.id, 'Anna', 'Nowak', 'Technical Recruiter', { phone: '+48 600 100 200' })
  const piotr = contact(northwind.id, 'Piotr', 'Zielinski', 'Engineering Team Lead', {
    linkedinUrl: 'https://www.linkedin.com/in/example-piotr',
    notes: 'Ran the tech interview; asked a lot about transactions and testing.',
  })
  const marta = contact(bluefin.id, 'Marta', 'Lewandowska', 'Talent Acquisition Partner')
  const tomasz = contact(amber.id, 'Tomasz', 'Wojcik', 'CTO', {
    linkedinUrl: 'https://www.linkedin.com/in/example-tomasz',
  })
  const ola = contact(tatra.id, 'Aleksandra', 'Mazur', 'Hiring Manager')
  const contacts = [anna, piotr, marta, tomasz, ola]

  // ---------------------------------------------------------------- documents

  const document = (
    type: DemoDocument['type'],
    name: string,
    days: number,
    file: { title: string, lines: string[] } | null,
    archived = false,
  ) => {
    const pdf = file ? samplePdf(file.title, file.lines) : null
    const created = at(days, 9)
    const record: DemoDocument = {
      id: id(),
      type,
      name,
      uploadDate: day(days),
      archived,
      contentType: pdf ? 'application/pdf' : null,
      fileSize: pdf ? pdf.size : null,
      dataUrl: pdf ? pdf.dataUrl : null,
      createdAt: created,
      updatedAt: created,
    }
    return record
  }

  const cvLines = (focus: string) => [
    'Alex Example - Junior Java Developer',
    `Focus: ${focus}`,
    '',
    'Skills: Java 21, Spring Boot, PostgreSQL, Docker, React, TypeScript',
    'Project: Job Tracker - full-stack job search tracker (this app)',
    '',
    'This is a sample file from the Job Tracker demo.',
  ]
  const cvOld = document(
    'CV', 'CV - Java Backend v1', -75, { title: 'Curriculum Vitae (v1)', lines: cvLines('backend') }, true)
  const cv = document('CV', 'CV - Java Backend v2', -26, { title: 'Curriculum Vitae', lines: cvLines('backend') })
  const cvData = document('CV', 'CV - Data Engineering', -16, { title: 'Curriculum Vitae', lines: cvLines('data') })
  const letter = document('COVER_LETTER', 'Cover letter - Northwind Labs', -19, {
    title: 'Cover letter',
    lines: ['Dear Northwind Labs team,', '', 'I would like to join your payments platform team...', '',
      'This is a sample file from the Job Tracker demo.'],
  })
  const certificate = document('OTHER', 'AWS Cloud Practitioner certificate', -40, {
    title: 'Certificate',
    lines: ['AWS Certified Cloud Practitioner', '', 'This is a sample file from the Job Tracker demo.'],
  })
  const documents = [cvOld, cv, cvData, letter, certificate]

  // ---------------------------------------------------------------- applications

  const pln = (min: number, max: number, basis: 'GROSS' | 'NET' = 'GROSS') =>
    ({ min, max, currency: 'PLN', period: 'MONTH' as const, basis })

  const seeds: ApplicationSeed[] = [
    {
      companyId: northwind.id,
      position: 'Junior Java Developer',
      offerUrl: 'https://www.pracuj.pl/praca/example-northwind',
      source: 'PRACUJ_PL',
      location: 'Warsaw',
      workMode: 'HYBRID',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(8000, 11000),
      rawDescription: [
        'Northwind Labs is looking for a Junior Java Developer to join the payments platform team.',
        '',
        'What you will do:',
        '- build and maintain REST services in Java 21 and Spring Boot',
        '- write integration tests with Testcontainers',
        '- take part in code review and on-call rotations once you are ready',
        '',
        'What we expect:',
        '- good knowledge of Java and SQL (PostgreSQL)',
        '- basics of Docker and CI/CD pipelines',
        '- English at B2 level',
        '',
        'We offer an employment contract, 8 000 - 11 000 PLN gross, a hybrid model (two days a week in the Warsaw',
        'office), a training budget and private medical care.',
      ].join('\n'),
      deadline: null,
      notes: 'Prepare: transaction isolation levels, how Spring proxies @Transactional, one story about a bug I fixed.',
      archived: false,
      nextStepAt: at(2, 14),
      nextStepNote: 'Final round with the head of engineering',
      documentIds: [cv.id, letter.id],
      history: [
        ['FOUND', at(-22, 0)],
        ['APPLIED', at(-20, 18, 30), 'Sent through pracuj.pl with the cover letter'],
        ['HR_SCREEN', at(-14, 11), '20-minute call; salary range confirmed', [anna.id]],
        ['TECH_INTERVIEW', at(-6, 15), 'Live coding (a REST endpoint) and questions about JPA', [piotr.id, anna.id]],
      ],
    },
    {
      companyId: bluefin.id,
      position: 'Junior Data Engineer',
      offerUrl: 'https://www.linkedin.com/jobs/view/example-bluefin',
      source: 'LINKEDIN',
      location: 'Krakow',
      workMode: 'REMOTE',
      employmentType: 'B2B',
      seniorityLevel: 'JUNIOR',
      salary: { min: 60, max: 80, currency: 'PLN', period: 'HOUR', basis: 'NET' },
      rawDescription: [
        'Bluefin Analytics builds data platforms for retail clients.',
        'You will write batch and streaming pipelines in Python and SQL, orchestrate them with Airflow and model',
        'data in dbt on top of Snowflake. Nice to have: Kafka, Spark, any cloud certificate.',
        'B2B contract, fully remote within Poland.',
      ].join('\n'),
      deadline: null,
      notes: null,
      archived: false,
      nextStepAt: at(1, 11),
      nextStepNote: 'Call with the recruiter',
      documentIds: [cvData.id],
      history: [
        ['FOUND', at(-12, 0)],
        ['APPLIED', at(-10, 9, 15), null],
        ['HR_SCREEN', at(-2, 16), 'Marta wrote on LinkedIn and proposed a call', [marta.id]],
      ],
    },
    {
      companyId: globex.id,
      position: 'Backend Developer (Spring Boot)',
      offerUrl: 'https://justjoin.it/offers/example-globex',
      source: 'JUST_JOIN_IT',
      location: 'Wroclaw',
      workMode: 'HYBRID',
      employmentType: 'B2B',
      seniorityLevel: 'MID',
      salary: pln(12000, 16000, 'NET'),
      rawDescription: 'Spring Boot microservices for a logistics client. Kafka, PostgreSQL, Kubernetes. 2+ years.',
      deadline: null,
      notes: 'A stretch: they ask for 2 years. Applied anyway.',
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cv.id],
      history: [
        ['FOUND', at(-19, 0)],
        ['APPLIED', at(-17, 20)],
      ],
    },
    {
      companyId: vistula.id,
      position: 'Java Developer - Payments',
      offerUrl: 'https://theprotocol.it/example-vistula',
      source: 'THE_PROTOCOL',
      location: 'Warsaw',
      workMode: 'ONSITE',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(9000, 12000),
      rawDescription: [
        'Join the team that runs card payments for over two million customers.',
        'Java 17+, Spring, Oracle and PostgreSQL, messaging with RabbitMQ. We value clean code and good tests.',
        'Recruitment: a short online test, a technical interview and a meeting with the team.',
      ].join('\n'),
      deadline: day(3),
      notes: null,
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [],
      history: [['FOUND', at(-2, 0)]],
    },
    {
      companyId: kestrel.id,
      position: 'Junior DevOps Engineer',
      offerUrl: 'https://www.pracuj.pl/praca/example-kestrel',
      source: 'PRACUJ_PL',
      location: 'Gdansk',
      workMode: 'HYBRID',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(9000, 12500),
      rawDescription: [
        'Kestrel Cloud runs managed Kubernetes for 400 companies.',
        'You will automate infrastructure with Terraform, keep CI/CD pipelines in GitHub Actions healthy and help',
        'the on-call team. Linux, networking basics and one scripting language required.',
      ].join('\n'),
      deadline: day(4),
      notes: 'Task: a Helm chart for a small service with health checks and a CI workflow.',
      archived: false,
      nextStepAt: at(4, 12),
      nextStepNote: 'Send the solution of the take-home task',
      documentIds: [cv.id],
      history: [
        ['FOUND', at(-15, 0)],
        ['APPLIED', at(-13, 8, 45)],
        ['HR_SCREEN', at(-8, 13), 'Short call, they sent the task right after'],
        ['TECH_TASK', at(-3, 10), 'One week for the task'],
      ],
    },
    {
      companyId: amber.id,
      position: 'Software Engineer',
      offerUrl: 'https://www.linkedin.com/jobs/view/example-amber',
      source: 'LINKEDIN',
      location: 'Poznan',
      workMode: 'REMOTE',
      employmentType: 'B2B',
      seniorityLevel: 'JUNIOR',
      salary: pln(10000, 13000, 'NET'),
      rawDescription: 'Full-stack work on a clinic scheduling product: Kotlin/Spring backend, React frontend.',
      deadline: null,
      notes: null,
      archived: false,
      nextStepAt: at(5, 10),
      nextStepNote: 'Meeting with the CTO and the product team',
      documentIds: [cv.id],
      history: [
        ['FOUND', at(-24, 0)],
        ['APPLIED', at(-23, 21)],
        ['HR_SCREEN', at(-17, 12), null, [tomasz.id]],
        ['TECH_INTERVIEW', at(-9, 14), 'System design of a booking service'],
        ['FINAL_INTERVIEW', at(-1, 16), 'Invited to the final round', [tomasz.id]],
      ],
    },
    {
      companyId: tatra.id,
      position: 'Junior Backend Developer',
      offerUrl: 'https://justjoin.it/offers/example-tatra',
      source: 'JUST_JOIN_IT',
      location: 'Krakow',
      workMode: 'HYBRID',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(8500, 10500),
      rawDescription: 'Backend for online multiplayer games: Java, Spring, Redis, WebSockets.',
      deadline: null,
      notes: 'Offer: 9 800 PLN gross. Decide by Friday; compare with Northwind after their final round.',
      archived: false,
      nextStepAt: at(3, 12),
      nextStepNote: 'Answer the offer',
      documentIds: [cv.id],
      history: [
        ['FOUND', at(-34, 0)],
        ['APPLIED', at(-33, 19)],
        ['HR_SCREEN', at(-26, 10), null, [ola.id]],
        ['TECH_TASK', at(-21, 9)],
        ['TECH_INTERVIEW', at(-12, 13), null, [ola.id]],
        ['OFFER_RECEIVED', at(-1, 17), 'Offer by e-mail with a contract draft', [ola.id]],
      ],
    },
    {
      companyId: northwind.id,
      position: 'Java Intern',
      offerUrl: null,
      source: 'OTHER',
      location: 'Warsaw',
      workMode: 'ONSITE',
      employmentType: 'ZLECENIE',
      seniorityLevel: 'INTERN',
      salary: null,
      rawDescription: null,
      deadline: null,
      notes: 'Feedback: good fundamentals, needed more Spring experience. They invited me to apply again later.',
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cvOld.id],
      history: [
        ['FOUND', at(-80, 0)],
        ['APPLIED', at(-79, 12)],
        ['HR_SCREEN', at(-72, 10), null, [anna.id]],
        ['TECH_INTERVIEW', at(-65, 14)],
        ['REJECTED', at(-58, 9), 'Polite rejection with feedback'],
      ],
    },
    {
      companyId: globex.id,
      position: 'Junior Software Engineer',
      offerUrl: 'https://www.pracuj.pl/praca/example-globex',
      source: 'PRACUJ_PL',
      location: 'Wroclaw',
      workMode: 'ONSITE',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(7000, 9000),
      rawDescription: null,
      deadline: null,
      notes: null,
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cvOld.id],
      history: [
        ['FOUND', at(-50, 0)],
        ['APPLIED', at(-48, 10)],
        ['GHOSTED', at(-18, 9), 'No answer after a month and two follow-ups'],
      ],
    },
    {
      companyId: bluefin.id,
      position: 'Junior QA Automation Engineer',
      offerUrl: null,
      source: 'LINKEDIN',
      location: 'Krakow',
      workMode: 'REMOTE',
      employmentType: 'B2B',
      seniorityLevel: 'JUNIOR',
      salary: null,
      rawDescription: null,
      deadline: null,
      notes: null,
      archived: true,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cvOld.id],
      history: [
        ['FOUND', at(-45, 0)],
        ['APPLIED', at(-44, 11)],
        ['WITHDRAWN', at(-30, 15), 'Withdrew: I want to stay in backend development'],
      ],
    },
    {
      companyId: kestrel.id,
      position: 'Summer Internship - Platform Team',
      offerUrl: null,
      source: 'OTHER',
      location: 'Gdansk',
      workMode: 'ONSITE',
      employmentType: 'ZLECENIE',
      seniorityLevel: 'INTERN',
      salary: pln(5000, 5000),
      rawDescription: null,
      deadline: null,
      notes: 'Three months of internship last summer; a good reference from the team.',
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cvOld.id],
      history: [
        ['FOUND', at(-200, 0)],
        ['APPLIED', at(-198, 10)],
        ['HR_SCREEN', at(-190, 12)],
        ['OFFER_RECEIVED', at(-180, 16)],
        ['ACCEPTED', at(-178, 10), 'Signed for July to September'],
      ],
    },
    {
      companyId: amber.id,
      position: 'Junior Full-stack Developer',
      offerUrl: 'https://www.linkedin.com/jobs/view/example-amber-fullstack',
      source: 'LINKEDIN',
      location: 'Poznan',
      workMode: 'REMOTE',
      employmentType: 'B2B',
      seniorityLevel: 'JUNIOR',
      salary: null,
      rawDescription: 'React and TypeScript on the frontend, Kotlin on the backend. Remote from anywhere in Poland.',
      deadline: day(12),
      notes: null,
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [],
      history: [['FOUND', at(-1, 0)]],
    },
    {
      companyId: vistula.id,
      position: 'Graduate Programme - Software Engineering',
      offerUrl: 'https://vistula.example.com/careers/graduate',
      source: 'OTHER',
      location: 'Warsaw',
      workMode: 'HYBRID',
      employmentType: 'UOP',
      seniorityLevel: 'INTERN',
      salary: pln(7500, 7500),
      rawDescription: null,
      deadline: null,
      notes: null,
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [cv.id],
      history: [
        ['FOUND', at(-7, 0)],
        ['APPLIED', at(-5, 22), 'Online form and a short video'],
      ],
    },
    {
      companyId: tatra.id,
      position: 'Junior Java Developer - Internal Tools',
      offerUrl: 'https://justjoin.it/offers/example-tatra-tools',
      source: 'JUST_JOIN_IT',
      location: 'Krakow',
      workMode: 'HYBRID',
      employmentType: 'UOP',
      seniorityLevel: 'JUNIOR',
      salary: pln(8000, 9500),
      rawDescription: null,
      deadline: null,
      notes: null,
      archived: false,
      nextStepAt: null,
      nextStepNote: null,
      documentIds: [],
      history: [['FOUND', at(-6, 0)]],
    },
  ]

  const applications: DemoApplication[] = []
  const history: DemoHistoryEntry[] = []
  for (const { history: steps, ...fields } of seeds) {
    const applicationId = id()
    const created = steps[0][1]
    const updated = steps.at(-1)![1]
    applications.push({ ...fields, id: applicationId, version: 0, createdAt: created, updatedAt: updated })
    for (const [status, changedAt, note, contactIds] of steps) {
      history.push({ id: id(), applicationId, status, changedAt, note: note ?? null, contactIds: contactIds ?? [] })
    }
  }

  // ---------------------------------------------------------------- AI summaries

  const [northwindJob, bluefinJob, , vistulaJob, kestrelJob] = applications
  const summary = (
    applicationId: number,
    language: string,
    days: number,
    summaryText: string,
    extra: Partial<DemoSummary> = {},
  ): DemoSummary => ({
    id: id(),
    applicationId,
    summaryText,
    generatedAt: at(days, 18),
    modelUsed: 'demo (no AI call)',
    language,
    editedAt: null,
    pinned: false,
    ...extra,
  })

  const summaries: DemoSummary[] = [
    summary(northwindJob.id, 'pl', -20, [
      'Rola: Junior Java Developer w zespole platformy płatności; budowa usług REST w Java 21 i Spring Boot.',
      'Wymagania:',
      '- Java i SQL (PostgreSQL)',
      '- podstawy Docker i CI/CD pipelines',
      '- angielski B2',
      'Technologie: Java 21, Spring Boot, PostgreSQL, Testcontainers, Docker',
      'Warunki: UoP, 8 000 - 11 000 PLN brutto, hybrydowo (Warszawa, 2 dni w biurze).',
    ].join('\n')),
    summary(northwindJob.id, 'en', -7, [
      'Role: Junior Java Developer on the payments platform team, building REST services in Java 21 and Spring Boot.',
      'Requirements:',
      '- Java and SQL (PostgreSQL)',
      '- Docker and CI/CD pipeline basics',
      '- English at B2 level',
      'Technologies: Java 21, Spring Boot, PostgreSQL, Testcontainers, Docker',
      'Conditions: employment contract, 8,000-11,000 PLN gross, hybrid in Warsaw (two office days a week).',
    ].join('\n'), {
      pinned: true,
      editedAt: at(-6, 9),
    }),
    summary(bluefinJob.id, 'en', -10, [
      'Role: Junior Data Engineer building batch and streaming pipelines for retail clients.',
      'Requirements:',
      '- Python and SQL',
      '- Airflow, dbt',
      'Technologies: Python, SQL, Airflow, dbt, Snowflake, Kafka (nice to have), Spark (nice to have)',
      'Conditions: B2B, 60-80 PLN net per hour, fully remote within Poland.',
    ].join('\n')),
    summary(vistulaJob.id, 'en', -1, [
      'Role: Java Developer on the card payments team serving over two million customers.',
      'Requirements:',
      '- Java 17+ and Spring',
      '- relational databases (Oracle, PostgreSQL)',
      '- clean code and testing',
      'Technologies: Java, Spring, Oracle, PostgreSQL, RabbitMQ',
      'Conditions: employment contract, 9,000-12,000 PLN gross, on-site in Warsaw; deadline soon.',
    ].join('\n')),
    summary(kestrelJob.id, 'en', -14, [
      'Role: Junior DevOps Engineer automating managed Kubernetes infrastructure.',
      'Requirements:',
      '- Linux and networking basics',
      '- one scripting language',
      'Technologies: Kubernetes, Terraform, GitHub Actions, Helm',
      'Conditions: employment contract, 9,000-12,500 PLN gross, hybrid in Gdansk.',
    ].join('\n')),
  ]

  return {
    schemaVersion: SCHEMA_VERSION,
    lastId,
    companies,
    contacts,
    applications,
    history,
    documents,
    summaries,
  }
}

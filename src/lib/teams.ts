/** What someone may do. A person has every area of every team they are in. */
export const AREAS = ["leads", "clients", "delivery", "prices", "money", "people", "support", "marketing", "company"] as const;
export type Area = (typeof AREAS)[number];

interface TeamInfo {
  name: string;
  does: string;
  /** What this team can open on top of what every employee has. */
  opens: string;
  areas: readonly Area[];
}

export const TEAMS = {
  leadership: {
    name: "Leadership",
    does: "Sets the direction, the packages and the prices, and has the last word.",
    opens: "Everything, including staff access, settings and the activity log",
    areas: AREAS,
  },
  sales: {
    name: "Sales",
    does: "Finds clients, talks to them and turns enquiries into projects.",
    opens: "Find problems, Find clients, Find gigs, leads, website messages, clients and project prices",
    areas: ["leads", "clients", "prices"],
  },
  projects: {
    name: "Projects",
    does: "Plans the work, puts people on it and gets it delivered on time.",
    opens: "All projects with their prices, everyone’s tasks and hours, clients and support",
    areas: ["delivery", "clients", "prices", "support"],
  },
  engineering: {
    name: "Engineering",
    does: "Builds and maintains the software.",
    opens: "Engineering tasks and the projects they work on, without prices",
    areas: [],
  },
  design: {
    name: "Design",
    does: "Designs how products look and work.",
    opens: "Design tasks and the projects they work on, without prices",
    areas: [],
  },
  quality: {
    name: "Quality",
    does: "Tests everything before a client sees it.",
    opens: "Quality tasks and the projects they work on, without prices",
    areas: [],
  },
  support: {
    name: "Support",
    does: "Answers clients after launch and gets their problems fixed.",
    opens: "Support requests, website messages, clients and all projects, without prices",
    areas: ["support", "clients"],
  },
  marketing: {
    name: "Marketing",
    does: "Makes people know and trust the company.",
    opens: "The marketing plan, the portfolio and the website’s content",
    areas: ["marketing"],
  },
  finance: {
    name: "Finance",
    does: "Collects what clients owe and pays the bills and salaries.",
    opens: "Payments, invoices, expenses, salaries, clients and project prices",
    areas: ["money", "prices", "clients"],
  },
  people: {
    name: "People",
    does: "Hires, welcomes and looks after everyone who works here.",
    opens: "Staff records, time off, hiring and website messages, but not salaries",
    areas: ["people"],
  },
} as const satisfies Record<string, TeamInfo>;

export type TeamId = keyof typeof TEAMS;
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];

export interface Access {
  id: number;
  teams: TeamId[];
}

/** True when the person has at least one of the areas. */
export const can = (user: Access, ...areas: Area[]) =>
  user.teams.some((t) => (TEAMS[t]?.areas as readonly Area[] | undefined)?.some((a) => areas.includes(a)));

export const isLeader = (user: Access) => user.teams.includes("leadership");

/** Teams that can see money or staff records. Only Leadership can put someone in them or change people who are. */
export const PROTECTED_TEAMS: readonly TeamId[] = ["leadership", "finance", "people"];

/** Whether someone may manage a person who is in, or is being put in, these teams. */
export const mayManage = (user: Access, teams: readonly TeamId[]) =>
  isLeader(user) || (can(user, "people") && !teams.some((t) => PROTECTED_TEAMS.includes(t)));

/** Nobody approves their own request, except Leadership, who may have nobody above them. */
export const mayDecide = (user: Access, area: Area, requesterId: number) =>
  can(user, area) && (requesterId !== user.id || isLeader(user));

/** Everyone else sees only the projects they, or their team, work on. */
export const seesAllProjects = (user: Access) => can(user, "delivery", "prices", "support");

export const teamNames = (teams: readonly TeamId[]) => teams.map((t) => TEAMS[t]?.name).filter(Boolean).join(", ");

export const mayEditPage = (user: Access, page: { team: TeamId | null; author_id: number }) =>
  page.author_id === user.id || can(user, "people") || (page.team !== null && user.teams.includes(page.team));

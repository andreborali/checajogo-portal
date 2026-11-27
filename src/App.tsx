import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  initializeAnalytics,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  trackAction,
} from "./analytics";
import type { AnalyticsConsent } from "./analytics";
import {
  countHits,
  makeId,
  parseBackup,
  parseBetText,
  parseDrawResultLine,
  parseNumberLine,
  sortBetsByHits,
} from "./domain/lottery";
import type { AppData, Bet, Contest } from "./types";
import { downloadBackup, loadData, mergeData, saveData } from "./storage/storage";

const ALL_CONTESTS = "all";
const NO_CONTEST = "none";
const BRAND_ICON_URL = "./checa-jogo-icon.webp";

type ContestFilter = typeof ALL_CONTESTS | typeof NO_CONTEST | string;

type TourStep = {
  target: string;
  title: string;
  description: string;
};

type TourPlacement = "top-left" | "top-right" | "bottom-left" | "bottom-right";

const TOUR_STEPS: TourStep[] = [
  {
    target: "contests",
    title: "Organize por concurso",
    description: "Em Gerenciar concursos, cadastre o número e a data do sorteio. Depois, associe suas apostas ao concurso para manter o histórico organizado.",
  },
  {
    target: "bet-entry",
    title: "Cadastre seus jogos",
    description: "Informe de 6 a 20 dezenas por aposta. Para cadastrar várias, use Colar lista ou abra um TXT/CSV; a prévia aponta linhas inválidas e combinações repetidas.",
  },
  {
    target: "contest-filter",
    title: "Confira o resultado",
    description: "Selecione um concurso para abrir o campo das dezenas sorteadas. Depois de informar o resultado, os jogos são ordenados pela quantidade de acertos.",
  },
  {
    target: "list-tools",
    title: "Gerencie suas apostas",
    description: "Veja os jogos e a contagem no cabeçalho. Você pode editar ou excluir uma aposta, selecionar várias para remover em lote ou remover todas.",
  },
  {
    target: "backup-actions",
    title: "Leve seus dados com você",
    description: "Exporte um arquivo JSON para guardar seus dados ou importe um backup. As informações ficam neste navegador; o backup ajuda a levá-las para outro.",
  },
];

function formatNumber(number: number): string {
  return String(number).padStart(2, "0");
}

function generateIllustrativeNumbers(): number[] {
  const numbers = Array.from({ length: 60 }, (_, index) => index + 1);
  for (let index = numbers.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [numbers[index], numbers[swapIndex]] = [numbers[swapIndex], numbers[index]];
  }
  return numbers.slice(0, 6).sort((first, second) => first - second);
}

function formatHitWord(hits: number): string {
  return hits === 1 ? "acerto" : "acertos";
}

function hasDuplicate(
  numbers: number[],
  contestId: string | null,
  bets: Bet[],
  excludeId?: string,
): boolean {
  const signature = [...numbers].sort((a, b) => a - b).join(",");
  return bets.some(
    (bet) =>
      bet.id !== excludeId &&
      bet.contestId === contestId &&
      [...bet.numbers].sort((a, b) => a - b).join(",") === signature,
  );
}

function Ball({ number, drawn = false }: { number: number; drawn?: boolean }) {
  return (
    <span className={`ball${drawn ? " ball--drawn" : ""}`} aria-label={`Dezena ${formatNumber(number)}`}>
      {formatNumber(number)}
    </span>
  );
}

function App() {
  const [data, setData] = useState<AppData>(() => loadData());
  const [illustrativeNumbers] = useState(generateIllustrativeNumbers);
  const [analyticsConsent, setAnalyticsConsentState] = useState<AnalyticsConsent>(() => readAnalyticsConsent());
  const [showAnalyticsConsent, setShowAnalyticsConsent] = useState(() => readAnalyticsConsent() === null);
  const [filter, setFilter] = useState<ContestFilter>(ALL_CONTESTS);
  const [entryContestId, setEntryContestId] = useState("");
  const [betInput, setBetInput] = useState("");
  const [editingBetId, setEditingBetId] = useState<string | null>(null);
  const [selectedBetIds, setSelectedBetIds] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importContestId, setImportContestId] = useState("");
  const [scrollToImportPanel, setScrollToImportPanel] = useState(false);
  const importPanelRef = useRef<HTMLElement | null>(null);
  const [showContestManager, setShowContestManager] = useState(false);
  const [contestNumber, setContestNumber] = useState("");
  const [contestDate, setContestDate] = useState("");
  const [editingContestId, setEditingContestId] = useState<string | null>(null);
  const [resultInput, setResultInput] = useState("");
  const [backupCandidate, setBackupCandidate] = useState<AppData | null>(null);
  const [backupFileName, setBackupFileName] = useState("");
  const [storageWarning, setStorageWarning] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState<number | null>(null);
  const [tourSpotlight, setTourSpotlight] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [tourPlacement, setTourPlacement] = useState<TourPlacement>("bottom-right");
  const tourTriggerRef = useRef<HTMLButtonElement | null>(null);
  const tourDialogRef = useRef<HTMLElement | null>(null);
  const tourWasOpenRef = useRef(false);
  const appOpenEventSentRef = useRef(false);
  const activeTourStep = tourStepIndex === null ? null : TOUR_STEPS[tourStepIndex];

  useEffect(() => {
    setStorageWarning(!saveData(data));
  }, [data]);

  useEffect(() => {
    if (analyticsConsent !== "granted") return;
    initializeAnalytics();
    if (!appOpenEventSentRef.current) {
      appOpenEventSentRef.current = true;
      trackAction("app_opened");
    }
  }, [analyticsConsent]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!scrollToImportPanel || !showImport) return;
    const frame = window.requestAnimationFrame(() => {
      importPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setScrollToImportPanel(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scrollToImportPanel, showImport]);

  useEffect(() => {
    if (!activeTourStep) {
      setTourSpotlight(null);
      return;
    }

    setTourSpotlight(null);
    const target = document.querySelector<HTMLElement>(`[data-tour="${activeTourStep.target}"]`);
    if (!target) {
      setTourSpotlight(null);
      return;
    }

    let frame = 0;
    const updateSpotlight = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const rect = target.getBoundingClientRect();
        const left = Math.max(8, rect.left - 8);
        const top = Math.max(8, rect.top - 8);
        const right = Math.min(window.innerWidth - 8, rect.right + 8);
        const bottom = Math.min(window.innerHeight - 8, rect.bottom + 8);
        const vertical = rect.top + rect.height / 2 < window.innerHeight / 2 ? "bottom" : "top";
        const horizontal = rect.left + rect.width / 2 < window.innerWidth / 2 ? "right" : "left";

        setTourSpotlight({
          top,
          left,
          width: Math.max(0, right - left),
          height: Math.max(0, bottom - top),
        });
        setTourPlacement(`${vertical}-${horizontal}` as TourPlacement);
      });
    };

    target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    window.addEventListener("scroll", updateSpotlight, { passive: true });
    window.addEventListener("resize", updateSpotlight);
    updateSpotlight();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateSpotlight);
      window.removeEventListener("resize", updateSpotlight);
    };
  }, [activeTourStep?.target]);

  useEffect(() => {
    if (tourStepIndex === null) {
      if (tourWasOpenRef.current) {
        tourWasOpenRef.current = false;
        tourTriggerRef.current?.focus();
      }
      return;
    }

    if (!tourWasOpenRef.current) {
      tourWasOpenRef.current = true;
      window.requestAnimationFrame(() => tourDialogRef.current?.focus());
    }
  }, [tourStepIndex]);

  const visibleBets = useMemo(() => {
    let bets = data.bets;
    if (filter === NO_CONTEST) bets = bets.filter((bet) => !bet.contestId);
    else if (filter !== ALL_CONTESTS) {
      bets = bets.filter((bet) => bet.contestId === filter);
    }

    const selectedContest = data.contests.find((contest) => contest.id === filter);
    if (selectedContest?.result) return sortBetsByHits(bets, selectedContest.result);
    return [...bets].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.bets, data.contests, filter]);

  const selectedContest = data.contests.find((contest) => contest.id === filter) ?? null;
  const parseResult = useMemo(() => parseBetText(importText), [importText]);
  const duplicateImportCount = useMemo(() => {
    const targetContestId = importContestId || null;
    const seen = new Set<string>();
    let duplicates = 0;
    parseResult.entries.forEach(({ numbers }) => {
      const signature = `${targetContestId ?? "none"}:${numbers.join(",")}`;
      if (
        hasDuplicate(numbers, targetContestId, data.bets) ||
        seen.has(signature)
      ) {
        duplicates += 1;
      }
      seen.add(signature);
    });
    return duplicates;
  }, [data.bets, importContestId, parseResult.entries]);

  const scoreSummary = useMemo(() => {
    if (!selectedContest?.result) return null;
    const counts = [6, 5, 4, 3, 2, 1, 0].map((hits) => ({
      hits,
      count: visibleBets.filter((bet) => countHits(bet.numbers, selectedContest.result!) === hits).length,
    }));
    return counts;
  }, [selectedContest, visibleBets]);

  function updateResultField(contest: Contest | null) {
    setResultInput(contest?.result?.map(formatNumber).join(" - ") ?? "");
  }

  function resetBetForm() {
    setBetInput("");
    setEditingBetId(null);
  }

  function chooseAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>) {
    saveAnalyticsConsent(consent);
    setAnalyticsConsentState(consent);
    setShowAnalyticsConsent(false);
  }

  function saveBet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let numbers: number[];
    try {
      numbers = parseNumberLine(betInput);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Confira as dezenas informadas.");
      return;
    }

    const contestId = entryContestId || null;
    const duplicate = hasDuplicate(numbers, contestId, data.bets, editingBetId ?? undefined);
    if (duplicate && !window.confirm("Já existe uma aposta igual neste concurso. Deseja salvar mesmo assim?")) {
      return;
    }

    trackAction(editingBetId ? "bet_updated" : "bet_created");
    if (editingBetId) {
      setData((current) => ({
        ...current,
        bets: current.bets.map((bet) =>
          bet.id === editingBetId ? { ...bet, numbers, contestId } : bet,
        ),
      }));
      setNotice("Aposta atualizada.");
    } else {
      const bet: Bet = {
        id: makeId(),
        numbers,
        contestId,
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({ ...current, bets: [bet, ...current.bets] }));
      setNotice("Aposta adicionada.");
    }
    resetBetForm();
  }

  function editBet(bet: Bet) {
    trackAction("bet_edit_started");
    setBetInput(bet.numbers.map(formatNumber).join(" - "));
    setEntryContestId(bet.contestId ?? "");
    setEditingBetId(bet.id);
    document.getElementById("bet-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function removeBet(id: string) {
    if (!window.confirm("Remover esta aposta?")) return;
    trackAction("bet_deleted");
    setData((current) => ({ ...current, bets: current.bets.filter((bet) => bet.id !== id) }));
    setSelectedBetIds((current) => current.filter((selectedId) => selectedId !== id));
    setNotice("Aposta removida.");
  }

  function removeSelectedBets() {
    if (!selectedBetIds.length) return;
    if (!window.confirm(`Remover ${selectedBetIds.length} aposta(s) selecionada(s)?`)) return;
    trackAction("bets_bulk_deleted");
    const selected = new Set(selectedBetIds);
    setData((current) => ({ ...current, bets: current.bets.filter((bet) => !selected.has(bet.id)) }));
    setSelectedBetIds([]);
    setNotice("Apostas selecionadas removidas.");
  }

  function removeAllBets() {
    if (!data.bets.length) return;
    if (!window.confirm(`Remover todas as ${data.bets.length} apostas? Concursos e resultados serão mantidos.`)) {
      return;
    }
    trackAction("bets_all_deleted");
    setData((current) => ({ ...current, bets: [] }));
    setSelectedBetIds([]);
    setNotice("Todas as apostas foram removidas. Concursos e resultados foram preservados.");
  }

  function addImportedBets() {
    if (!parseResult.entries.length) {
      setNotice("Não há linhas válidas para importar.");
      return;
    }
    trackAction("bets_imported");
    const targetContestId = importContestId || null;
    const newBets: Bet[] = parseResult.entries.map(({ numbers }) => ({
      id: makeId(),
      numbers,
      contestId: targetContestId,
      createdAt: new Date().toISOString(),
    }));
    setData((current) => ({ ...current, bets: [...newBets, ...current.bets] }));
    setNotice(`${newBets.length} aposta(s) importada(s).`);
    setImportText("");
    setShowImport(false);
  }

  async function readBetFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setImportText(await file.text());
      trackAction("bet_file_loaded");
      setShowImport(true);
      setScrollToImportPanel(true);
    } catch {
      setNotice("Não foi possível ler esse arquivo.");
    } finally {
      event.target.value = "";
    }
  }

  function saveContest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rawNumber = contestNumber.trim();
    if (!/^\d{1,6}$/.test(rawNumber) || Number(rawNumber) < 1) {
      setNotice("Informe um número de concurso com até seis algarismos.");
      return;
    }
    const trimmedNumber = String(Number(rawNumber));
    if (
      data.contests.some(
        (contest) => contest.id !== editingContestId && contest.number === trimmedNumber,
      )
    ) {
      setNotice("Esse número de concurso já está cadastrado.");
      return;
    }

    trackAction(editingContestId ? "contest_updated" : "contest_created");
    if (editingContestId) {
      const updated = data.contests.map((contest) =>
        contest.id === editingContestId
          ? { ...contest, number: trimmedNumber, date: contestDate }
          : contest,
      );
      setData((current) => ({ ...current, contests: updated }));
      setNotice(`Concurso ${trimmedNumber} atualizado.`);
    } else {
      const contest: Contest = {
        id: makeId(),
        number: trimmedNumber,
        date: contestDate,
        result: null,
      };
      setData((current) => ({ ...current, contests: [contest, ...current.contests] }));
      setFilter(contest.id);
      setEntryContestId(contest.id);
      setImportContestId(contest.id);
      setResultInput("");
      setNotice(`Concurso ${trimmedNumber} criado.`);
    }
    setContestNumber("");
    setContestDate("");
    setEditingContestId(null);
  }

  function editContest(contest: Contest) {
    trackAction("contest_edit_started");
    setContestNumber(contest.number);
    setContestDate(contest.date);
    setEditingContestId(contest.id);
  }

  function removeContest(contest: Contest) {
    const relatedCount = data.bets.filter((bet) => bet.contestId === contest.id).length;
    const relatedIds = new Set(data.bets.filter((bet) => bet.contestId === contest.id).map((bet) => bet.id));
    const message = `Excluir o concurso ${contest.number}, seu resultado e ${relatedCount} aposta(s) associada(s)?`;
    if (!window.confirm(message)) return;
    trackAction("contest_deleted");
    setData((current) => ({
      ...current,
      contests: current.contests.filter((item) => item.id !== contest.id),
      bets: current.bets.filter((bet) => bet.contestId !== contest.id),
    }));
    setSelectedBetIds((current) => current.filter((id) => !relatedIds.has(id)));
    if (filter === contest.id) setFilter(ALL_CONTESTS);
    if (entryContestId === contest.id) setEntryContestId("");
    if (importContestId === contest.id) setImportContestId("");
    setNotice(`Concurso ${contest.number} e suas apostas foram removidos.`);
  }

  function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedContest) return;
    let numbers: number[];
    try {
      numbers = parseDrawResultLine(resultInput);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Confira as dezenas sorteadas.");
      return;
    }
    trackAction("draw_result_saved");
    setData((current) => ({
      ...current,
      contests: current.contests.map((contest) =>
        contest.id === selectedContest.id ? { ...contest, result: numbers } : contest,
      ),
    }));
    setNotice(`Resultado do concurso ${selectedContest.number} salvo.`);
  }

  function clearResult() {
    if (!selectedContest?.result) return;
    if (!window.confirm(`Apagar o resultado do concurso ${selectedContest.number}?`)) return;
    trackAction("draw_result_cleared");
    setData((current) => ({
      ...current,
      contests: current.contests.map((contest) =>
        contest.id === selectedContest.id ? { ...contest, result: null } : contest,
      ),
    }));
    setNotice("Resultado removido.");
  }

  function toggleBet(id: string) {
    trackAction("bet_selection_changed");
    setSelectedBetIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function toggleVisibleBets() {
    trackAction("visible_bets_selection_toggled");
    const visibleIds = visibleBets.map((bet) => bet.id);
    const allSelected = visibleIds.every((id) => selectedBetIds.includes(id));
    setSelectedBetIds((current) =>
      allSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    );
  }

  function handleBackupFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackupFileName(file.name);
    file
      .text()
      .then((text) => {
        try {
          setBackupCandidate(parseBackup(JSON.parse(text)));
          trackAction("backup_file_loaded");
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "Não foi possível ler o backup.");
          setBackupFileName("");
        }
      })
      .catch(() => setNotice("Não foi possível abrir esse arquivo."));
    event.target.value = "";
  }

  function applyBackup(mode: "merge" | "replace") {
    if (!backupCandidate) return;
    if (mode === "replace" && !window.confirm("Substituir todos os concursos e apostas locais pelo conteúdo do backup?")) {
      return;
    }
    trackAction(mode === "merge" ? "backup_merged" : "backup_replaced");
    setData((current) => (mode === "merge" ? mergeData(current, backupCandidate) : backupCandidate));
    setSelectedBetIds([]);
    setFilter(ALL_CONTESTS);
    setBackupCandidate(null);
    setBackupFileName("");
    setNotice(mode === "merge" ? "Backup mesclado com os dados locais." : "Backup restaurado.");
  }

  function startTour() {
    trackAction("guided_tour_started");
    setTourSpotlight(null);
    setTourStepIndex(0);
  }

  function endTour(completed = false) {
    if (tourStepIndex !== null) {
      trackAction(completed ? "guided_tour_completed" : "guided_tour_closed");
    }
    setTourStepIndex(null);
  }

  function toggleImportPanel() {
    if (showImport) {
      setShowImport(false);
      return;
    }
    trackAction("import_panel_opened");
    setShowImport(true);
    setScrollToImportPanel(true);
  }

  function toggleContestManager() {
    const willOpen = !showContestManager;
    trackAction(willOpen ? "contest_manager_opened" : "contest_manager_closed");
    setShowContestManager(willOpen);
  }

  function handleTourKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      endTour();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = tourDialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === tourDialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const selectedVisibleCount = visibleBets.filter((bet) => selectedBetIds.includes(bet.id)).length;
  const allVisibleSelected = visibleBets.length > 0 && selectedVisibleCount === visibleBets.length;

  return (
    <main className="site-shell">
      <header className="masthead">
        <div className="masthead-inner">
          <a className="wordmark" href="#inicio" aria-label="Checa Jogo — início">
            <img className="wordmark-icon" src={BRAND_ICON_URL} alt="" />
            <span>CHECA<span className="wordmark-accent">JOGO</span></span>
          </a>
          <div className="local-badge"><span className="status-dot" /> Seus dados ficam neste navegador</div>
        </div>
      </header>

      <section className="hero" id="inicio">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">SEUS JOGOS, SEM COMPLICAÇÃO</p>
            <h1>Dezenas na mão.<br /><span>Resultado na tela.</span></h1>
            <p className="hero-description">Organize suas apostas da Mega-Sena e descubra seus acertos em segundos.</p>
            <div className="hero-actions">
              <button
                className="hero-link hero-link--tour"
                type="button"
                ref={tourTriggerRef}
                aria-haspopup="dialog"
                aria-controls="guided-tour-dialog"
                onClick={startTour}
              >
                Como usar o Checa Jogo?
              </button>
              <a className="hero-link" href="#apostas" onClick={() => trackAction("bet_list_opened")}>Ver minhas apostas <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <div className="hero-draw" aria-label="Exemplo aleatório de seis dezenas da Mega-Sena">
            <span className="draw-caption">SUA PRÓXIMA CONFERÊNCIA*</span>
            <div className="hero-balls">
              {illustrativeNumbers.map((number, index) => (
                <span className={`hero-ball hero-ball-${index + 1}`} key={number}>{formatNumber(number)}</span>
              ))}
            </div>
            <small className="draw-disclaimer">* Dezenas acima são meramente ilustrativas; não representam previsão.</small>
            <span className="draw-note">Uma aposta. Seis possibilidades.</span>
          </div>
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
        </div>
      </section>

      <section className="quick-stats" aria-label="Resumo dos seus cadastros">
        <div className="quick-stats-inner">
          <div><span className="stat-value">{data.bets.length}</span><span className="stat-label">apostas guardadas</span></div>
          <div><span className="stat-value">{data.contests.length}</span><span className="stat-label">concursos</span></div>
          <div><span className="stat-value">{data.contests.filter((contest) => contest.result).length}</span><span className="stat-label">resultados conferíveis</span></div>
          <span className="stats-accent" aria-hidden="true" />
        </div>
      </section>

      {notice && <div className="notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Fechar aviso">×</button></div>}
      {storageWarning && (
        <div className="notice notice--warning" role="alert">
          Não foi possível gravar no armazenamento local. Exporte um backup para preservar seus dados.
        </div>
      )}

      <section className="workspace" id="apostas">
        <div className="section-heading">
          <div>
            <p className="eyebrow eyebrow--dark">PAINEL DE CONTROLE</p>
            <h2>Suas apostas</h2>
          </div>
          <button className="button button--outline button--small" type="button" data-tour="contests" onClick={toggleContestManager}>
            {showContestManager ? "Fechar concursos" : "Gerenciar concursos"}
          </button>
        </div>

        <div className="filter-bar">
          <div className="filter-controls">
            <label htmlFor="contest-filter">Exibindo</label>
            <select
              id="contest-filter"
              data-tour="contest-filter"
              value={filter}
              onChange={(event) => {
                const next = event.target.value;
                trackAction("contest_filter_changed");
                setFilter(next);
                updateResultField(data.contests.find((contest) => contest.id === next) ?? null);
                setSelectedBetIds([]);
              }}
            >
              <option value={ALL_CONTESTS}>Todos os jogos</option>
              <option value={NO_CONTEST}>Sem concurso</option>
              {data.contests.map((contest) => (
                <option value={contest.id} key={contest.id}>Concurso {contest.number}</option>
              ))}
            </select>
          </div>
        </div>

        {showContestManager && (
          <section className="contest-manager" aria-labelledby="contest-title">
            <div className="subsection-heading">
              <div><p className="eyebrow eyebrow--dark">HISTÓRICO</p><h3 id="contest-title">Concursos</h3></div>
              <p>Associe jogos e guarde os resultados de cada sorteio.</p>
            </div>
            <form className="contest-form" onSubmit={saveContest}>
              <label>
                Número do concurso
                <input
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Ex.: 3088"
                  value={contestNumber}
                  onChange={(event) => setContestNumber(event.target.value.replace(/\D/g, ""))}
                  required
                />
              </label>
              <label>
                Data do sorteio <span className="optional">(opcional)</span>
                <input type="date" value={contestDate} onChange={(event) => setContestDate(event.target.value)} />
              </label>
              <button className="button button--green" type="submit">{editingContestId ? "Salvar concurso" : "Adicionar concurso"}</button>
              {editingContestId && <button className="text-button" type="button" onClick={() => { setEditingContestId(null); setContestNumber(""); setContestDate(""); }}>Cancelar edição</button>}
            </form>
            {data.contests.length > 0 ? (
              <div className="contest-list">
                {data.contests.map((contest) => (
                  <div className="contest-row" key={contest.id}>
                    <div className="contest-number">#{contest.number}</div>
                    <div className="contest-meta">
                      <strong>{contest.date ? new Date(`${contest.date}T12:00:00`).toLocaleDateString("pt-BR") : "Data não informada"}</strong>
                      <span>{data.bets.filter((bet) => bet.contestId === contest.id).length} jogos · {contest.result ? "resultado cadastrado" : "aguardando resultado"}</span>
                    </div>
                    <button className="text-button" type="button" onClick={() => { trackAction("contest_opened"); setFilter(contest.id); updateResultField(contest); setSelectedBetIds([]); }}>Abrir</button>
                    <button className="icon-button" type="button" onClick={() => editContest(contest)} aria-label={`Editar concurso ${contest.number}`}>Editar</button>
                    <button className="icon-button icon-button--danger" type="button" onClick={() => removeContest(contest)} aria-label={`Excluir concurso ${contest.number}`}>Excluir</button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-note">Ainda não há concursos. Você pode cadastrar apostas sem associá-las a um concurso.</p>
            )}
          </section>
        )}

        {selectedContest && (
          <section className="result-panel" aria-labelledby="result-title">
            <div className="result-panel-copy">
              <p className="eyebrow">CONFERÊNCIA DO CONCURSO</p>
              <h3 id="result-title">Concurso {selectedContest.number}</h3>
              <p>{selectedContest.date ? `Sorteio em ${new Date(`${selectedContest.date}T12:00:00`).toLocaleDateString("pt-BR")}` : "Cadastre as dezenas sorteadas para conferir seus jogos."}</p>
            </div>
            <form className="result-form" onSubmit={saveResult}>
              <label htmlFor="result-numbers">Dezenas sorteadas</label>
              <div className="result-input-row">
                <input
                  id="result-numbers"
                  value={resultInput}
                  onChange={(event) => setResultInput(event.target.value)}
                  placeholder="Ex.: 04 - 12 - 23 - 35 - 44 - 58"
                  aria-describedby="result-help"
                />
                <button className="button button--yellow" type="submit">{selectedContest.result ? "Atualizar" : "Conferir"}</button>
              </div>
              <span id="result-help" className="input-hint">Seis dezenas únicas entre 01 e 60.</span>
              {selectedContest.result && (
                <div className="saved-result">
                  <div className="ball-row ball-row--small">
                    {selectedContest.result.map((number) => <Ball key={number} number={number} drawn />)}
                  </div>
                  <button className="text-button text-button--light" type="button" onClick={clearResult}>Apagar resultado</button>
                </div>
              )}
            </form>
          </section>
        )}

        {selectedContest?.result && scoreSummary && (
          <div className="score-strip" aria-label="Resumo dos acertos">
            {scoreSummary.filter(({ hits }) => hits >= 3).map(({ hits, count }) => (
              <div className={`score-chip${hits === 6 ? " score-chip--jackpot" : ""}`} key={hits}>
                <strong>{count}</strong>
                <span>{count === 1 ? "aposta" : "apostas"} com {hits} {formatHitWord(hits)}</span>
              </div>
            ))}
            <div className="score-total">{visibleBets.length} jogos conferidos</div>
          </div>
        )}

        <div className="workspace-grid">
          <section className="entry-card" id="bet-form" aria-labelledby="entry-title">
            <div className="card-heading">
              <span className="step-number">01</span>
              <div><p className="eyebrow eyebrow--dark">CADASTRO RÁPIDO</p><h3 id="entry-title">{editingBetId ? "Editar aposta" : "Adicionar aposta"}</h3></div>
            </div>
            <form onSubmit={saveBet}>
              <label htmlFor="bet-numbers">Dezenas da aposta</label>
              <input
                id="bet-numbers"
                data-tour="bet-entry"
                value={betInput}
                onChange={(event) => setBetInput(event.target.value)}
                placeholder="03 - 12 - 25 - 38 - 44 - 59"
                aria-describedby="bet-help"
                required
              />
              <span id="bet-help" className="input-hint">Informe de 6 a 20 dezenas, separadas por espaço, hífen ou vírgula. A ordem não importa.</span>
              <label htmlFor="entry-contest">Associar ao concurso</label>
              <select id="entry-contest" value={entryContestId} onChange={(event) => setEntryContestId(event.target.value)}>
                <option value="">Sem concurso</option>
                {data.contests.map((contest) => <option key={contest.id} value={contest.id}>Concurso {contest.number}</option>)}
              </select>
              <div className="form-actions">
                <button className="button button--green" type="submit">{editingBetId ? "Salvar alterações" : "Adicionar jogo"}</button>
                {editingBetId && <button className="text-button" type="button" onClick={resetBetForm}>Cancelar</button>}
              </div>
            </form>
            <div className="card-divider"><span>ou importe uma lista</span></div>
            <div className="import-actions">
              <button className="button button--pale" type="button" onClick={toggleImportPanel}>{showImport ? "Fechar importação" : "Colar lista"}</button>
              <label className="button button--pale file-button">
                Abrir TXT / CSV
                <input type="file" accept=".txt,.csv,text/plain,text/csv" onChange={readBetFile} />
              </label>
            </div>
          </section>

          <section className="list-card" aria-labelledby="list-title">
            <div className="list-heading">
              <div>
                <p className="eyebrow eyebrow--dark">SEU PAINEL</p>
                <h3 id="list-title">{selectedContest ? `Jogos do concurso ${selectedContest.number}` : filter === NO_CONTEST ? "Jogos sem concurso" : "Todos os jogos"}</h3>
                {selectedContest?.result && <span className="sort-note">Ordenados por quantidade de acertos</span>}
              </div>
              <span className="list-count">{visibleBets.length} {visibleBets.length === 1 ? "aposta" : "apostas"}</span>
            </div>

            <div className="list-toolbar" data-tour="list-tools">
              <label className="check-label">
                <input type="checkbox" checked={allVisibleSelected} onChange={toggleVisibleBets} disabled={!visibleBets.length} />
                Selecionar todos
              </label>
              <div className="toolbar-actions">
                {selectedBetIds.length > 0 && <button className="text-button text-button--danger" type="button" onClick={removeSelectedBets}>Remover selecionadas ({selectedBetIds.length})</button>}
                <button className="text-button text-button--danger" type="button" onClick={removeAllBets} disabled={!data.bets.length}>Remover todas as apostas</button>
              </div>
            </div>

            {visibleBets.length ? (
              <div className="bet-list">
                {visibleBets.map((bet, index) => {
                  const hits = selectedContest?.result ? countHits(bet.numbers, selectedContest.result) : null;
                  return (
                    <article className={`bet-row${hits !== null && hits >= 3 ? " bet-row--hit" : ""}`} key={bet.id}>
                      <label className="bet-select" aria-label={`Selecionar aposta ${index + 1}`}>
                        <input type="checkbox" checked={selectedBetIds.includes(bet.id)} onChange={() => toggleBet(bet.id)} />
                      </label>
                      <span className="bet-index">{String(index + 1).padStart(2, "0")}</span>
                      <div className="ball-row">
                        {bet.numbers.map((number) => (
                          <Ball key={number} number={number} drawn={Boolean(selectedContest?.result?.includes(number))} />
                        ))}
                      </div>
                      {hits !== null && (
                        <span className={`hit-label${hits >= 3 ? " hit-label--prize" : ""}`}>
                          <strong>{hits}</strong><span>{formatHitWord(hits)}</span>
                        </span>
                      )}
                      <div className="bet-actions">
                        <button className="icon-button" type="button" onClick={() => editBet(bet)} aria-label="Editar aposta">Editar</button>
                        <button className="icon-button icon-button--danger" type="button" onClick={() => removeBet(bet.id)} aria-label="Remover aposta">Excluir</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-balls"><Ball number={7} /><Ball number={24} /><Ball number={52} /></div>
                <h4>Ainda não há apostas por aqui</h4>
                <p>Cadastre um jogo ou importe sua lista para começar.</p>
              </div>
            )}
          </section>
        </div>

        {showImport && (
          <section className="import-panel" ref={importPanelRef} aria-labelledby="import-title">
            <div className="subsection-heading">
              <div><p className="eyebrow eyebrow--dark">IMPORTAÇÃO EM LOTE</p><h3 id="import-title">Cole sua lista</h3></div>
              <p>Uma aposta por linha, com 6 a 20 dezenas separadas por espaços, hífens ou vírgulas.</p>
            </div>
            <label htmlFor="import-text">Lista de apostas</label>
            <textarea
              id="import-text"
              rows={7}
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
              placeholder={"16 - 24 - 27 - 34 - 38 - 47\n01 - 07 - 10 - 41 - 57 - 59"}
            />
            <div className="import-options">
              <label htmlFor="import-contest">Associar apostas a</label>
              <select id="import-contest" value={importContestId} onChange={(event) => setImportContestId(event.target.value)}>
                <option value="">Sem concurso</option>
                {data.contests.map((contest) => <option key={contest.id} value={contest.id}>Concurso {contest.number}</option>)}
              </select>
              <span>{parseResult.entries.length} válidas · {parseResult.issues.length} com erro</span>
            </div>
            {parseResult.issues.length > 0 && (
              <div className="issue-list" role="status">
                {parseResult.issues.slice(0, 5).map((issue) => (
                  <p key={issue.line}><strong>Linha {issue.line}:</strong> {issue.message} <span>({issue.value})</span></p>
                ))}
                {parseResult.issues.length > 5 && <p>Mais {parseResult.issues.length - 5} linha(s) inválida(s).</p>}
              </div>
            )}
            {parseResult.entries.length > 0 && (
              <div className="import-preview" aria-label="Prévia das apostas válidas">
                <span className="preview-title">PRÉVIA · primeiras {Math.min(4, parseResult.entries.length)} apostas</span>
                {parseResult.entries.slice(0, 4).map((entry) => (
                  <div className="preview-row" key={entry.line}>
                    <span>Linha {entry.line}</span>
                    <div className="ball-row ball-row--small">
                      {entry.numbers.map((number) => <Ball key={number} number={number} />)}
                    </div>
                  </div>
                ))}
                {parseResult.entries.length > 4 && <span className="input-hint">e mais {parseResult.entries.length - 4} aposta(s) válida(s)</span>}
              </div>
            )}
            {duplicateImportCount > 0 && <p className="duplicate-warning">{duplicateImportCount} combinação(ões) repetida(s) neste concurso; serão importadas mesmo assim.</p>}
            <div className="form-actions">
              <button className="button button--green" type="button" onClick={addImportedBets} disabled={!parseResult.entries.length}>
                Importar {parseResult.entries.length} aposta(s) válida(s)
              </button>
              <button className="text-button" type="button" onClick={() => { setImportText(""); setShowImport(false); }}>Cancelar</button>
            </div>
          </section>
        )}
      </section>

      <section className="backup-panel">
        <div className="backup-inner">
          <div>
            <p className="eyebrow">SEUS DADOS, SEU CONTROLE</p>
            <h3>Leve seus jogos com você.</h3>
            <p>Exporte um backup para guardar ou restaurar seus dados em outro navegador.</p>
          </div>
          <div className="backup-actions" data-tour="backup-actions">
            <p className="backup-actions-title">Seu Backup</p>
            <div className="backup-buttons">
              <label className="button button--yellow file-button">
                Importar JSON
                <input type="file" accept=".json,application/json" onChange={handleBackupFile} />
              </label>
              <button className="button button--pale" type="button" onClick={() => { trackAction("backup_exported"); downloadBackup(data); }}>
                Exportar JSON
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-top">
            <a className="wordmark wordmark--footer" href="#inicio"><img className="wordmark-icon" src={BRAND_ICON_URL} alt="" /><span>CHECA<span className="wordmark-accent">JOGO</span></span></a>
            <p>Feito para organizar. O resultado é sempre seu.</p>
            <span>Sem conta · Dados locais · Analytics opcional</span>
            <button
              className="text-button privacy-settings-button"
              type="button"
              aria-controls="privacy-consent-panel"
              aria-expanded={showAnalyticsConsent}
              onClick={() => setShowAnalyticsConsent(true)}
            >
              Preferências de privacidade
            </button>
          </div>
          <div className="footer-disclaimer" aria-labelledby="footer-disclaimer-title">
            <h2 id="footer-disclaimer-title">Aviso legal, uso e privacidade</h2>
            <p>
              Checa Jogo é uma ferramenta independente, sem vínculo com a Caixa Econômica Federal,
              loterias oficiais ou sites e operadores de apostas. Não é um canal oficial, não realiza
              apostas nem valida bilhetes. A conferência apenas compara as dezenas digitadas pelo
              usuário e serve para organização pessoal; não tem valor oficial, não confirma prêmio e
              não substitui a consulta dos resultados e regras nos canais oficiais.
            </p>
            <p>
              Os jogos, concursos e resultados informados ficam somente no armazenamento local deste
              navegador. Com sua autorização, o Checa Jogo carrega o Google Tag Manager para registrar
              ações gerais de uso, como cadastro, importação e exportação. Esses eventos não incluem
              dezenas, concursos, resultados, textos digitados, nomes de arquivos ou identificadores
              das apostas. O Google poderá processar dados técnicos e cookies conforme sua política
              de privacidade. Sem consentimento, o script não é carregado. Se você retirar o
              consentimento depois de aceitar, o app atualiza a escolha e deixa de enfileirar novos
              eventos de ação; a tag já carregada pode permanecer até a página ser recarregada.
              A escolha pode ser alterada em Preferências de privacidade. Os dados das apostas não são enviados
              aos serviços de analytics, sincronizados nem criptografados pelo Checa Jogo.
              Quem tiver acesso a este perfil do navegador poderá visualizá-los, e limpar os dados
              do navegador poderá apagá-los.
            </p>
            <p>
              A ferramenta é fornecida como apoio pessoal, sem garantia de disponibilidade ou ausência
              de erros. O autor não se responsabiliza por resultados digitados incorretamente, decisões
              tomadas com base na conferência ou uso indevido, na extensão permitida pela legislação.
              O provedor de hospedagem ainda poderá tratar metadados técnicos de acesso conforme sua
              própria política de privacidade.
            </p>
          </div>
        </div>
      </footer>

      {showAnalyticsConsent && (
        <aside className="privacy-consent" id="privacy-consent-panel" aria-labelledby="privacy-consent-title">
          <div className="privacy-consent-copy">
            <h2 id="privacy-consent-title">Privacidade e métricas de uso</h2>
            <p>
              Com sua autorização, o Checa Jogo carrega o Google Tag Manager para medir visitas e ações
              gerais. Registramos apenas o tipo de ação: não enviamos dezenas, concursos, resultados,
              textos digitados ou nomes de arquivos. O Google pode processar dados técnicos e cookies
              conforme sua política de privacidade.
            </p>
            <a href="https://policies.google.com/privacy?hl=pt-BR" target="_blank" rel="noreferrer">
              Política de privacidade do Google
            </a>
          </div>
          <div className="privacy-consent-actions">
            <button className="button button--outline" type="button" onClick={() => chooseAnalyticsConsent("denied")}>
              Recusar
            </button>
            <button className="button button--green" type="button" onClick={() => chooseAnalyticsConsent("granted")}>
              Aceitar
            </button>
          </div>
        </aside>
      )}

      {tourStepIndex !== null && activeTourStep && (
        <div
          className={`tour-overlay${tourSpotlight ? "" : " tour-overlay--waiting"}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) endTour();
          }}
        >
          {tourSpotlight && (
            <div
              className="tour-spotlight"
              aria-hidden="true"
              style={{
                top: tourSpotlight.top,
                left: tourSpotlight.left,
                width: tourSpotlight.width,
                height: tourSpotlight.height,
              }}
            />
          )}
          <section
            className={`tour-dialog tour-dialog--${tourPlacement}`}
            id="guided-tour-dialog"
            ref={tourDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-step-title"
            aria-describedby="tour-step-description"
            tabIndex={-1}
            onKeyDown={handleTourKeyDown}
          >
            <div className="tour-dialog-heading">
              <span className="tour-step-count">GUIA RÁPIDO · {tourStepIndex + 1} / {TOUR_STEPS.length}</span>
              <button className="tour-close" type="button" aria-label="Encerrar tour" onClick={() => endTour()}>×</button>
            </div>
            <h2 id="tour-step-title" aria-live="polite">{activeTourStep.title}</h2>
            <p id="tour-step-description">{activeTourStep.description}</p>
            <div
              className="tour-progress"
              role="progressbar"
              aria-label="Progresso do tour"
              aria-valuemin={1}
              aria-valuemax={TOUR_STEPS.length}
              aria-valuenow={tourStepIndex + 1}
            >
              <span style={{ width: `${((tourStepIndex + 1) / TOUR_STEPS.length) * 100}%` }} />
            </div>
            <div className="tour-dialog-actions">
              <button className="tour-exit" type="button" onClick={() => endTour()}>Encerrar tour</button>
              <div className="tour-navigation">
                <button
                  className="button button--pale"
                  type="button"
                  disabled={tourStepIndex === 0}
                  onClick={() => { trackAction("guided_tour_step_changed"); setTourStepIndex((step) => step === null ? 0 : Math.max(0, step - 1)); }}
                >
                  Voltar
                </button>
                {tourStepIndex === TOUR_STEPS.length - 1 ? (
                  <button className="button button--green" type="button" onClick={() => endTour(true)}>Concluir</button>
                ) : (
                  <button
                    className="button button--green"
                    type="button"
                    onClick={() => { trackAction("guided_tour_step_changed"); setTourStepIndex((step) => step === null ? 0 : Math.min(TOUR_STEPS.length - 1, step + 1)); }}
                  >
                    Próximo
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {backupCandidate && (
        <div className="modal-backdrop" role="presentation">
          <section className="backup-modal" role="dialog" aria-modal="true" aria-labelledby="backup-modal-title">
            <button className="modal-close" type="button" aria-label="Fechar" onClick={() => { setBackupCandidate(null); setBackupFileName(""); }}>×</button>
            <p className="eyebrow eyebrow--dark">BACKUP VALIDADO</p>
            <h3 id="backup-modal-title">Como importar seus dados?</h3>
            <p><strong>{backupFileName}</strong> contém {backupCandidate.contests.length} concurso(s) e {backupCandidate.bets.length} aposta(s).</p>
            <button className="button button--green button--full" type="button" onClick={() => applyBackup("merge")}>Mesclar com o que já existe</button>
            <button className="button button--outline button--full" type="button" onClick={() => applyBackup("replace")}>Substituir os dados locais</button>
            <span className="input-hint">A substituição pede confirmação e não pode ser desfeita.</span>
          </section>
        </div>
      )}
    </main>
  );
}

export default App;

import Court from "./Court";

function TurnSkeleton() {
  return (
    <div className="loadingTurn">
      <article className="hero">
        <Court />
        <div className="details">
          <span className="placeholder" />
          <span className="placeholder timePlaceholder" />
          <span className="placeholder" />
          <span className="placeholder" />
          <span className="placeholder actionPlaceholder" />
        </div>
      </article>
      <div className="columns">
        {[0, 1].map((i) => (
          <section key={i}>
            <span className="placeholder" />
            <span className="placeholder" />
            <span className="placeholder" />
          </section>
        ))}
      </div>
    </div>
  );
}

function Lines() {
  return (
    <span className="loadingLines">
      <span className="placeholder" />
      <span className="placeholder" />
    </span>
  );
}

function PlayersSkeleton() {
  return (
    <section>
      <div className="grid">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="row">
            <span className="placeholder avatar" />
            <Lines />
          </div>
        ))}
      </div>
    </section>
  );
}

function HistorySkeleton() {
  return (
    <section>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="eventRow loadingEvent">
          <span className="placeholder" />
          <Lines />
        </div>
      ))}
    </section>
  );
}

function RankingSkeleton() {
  return (
    <section className="ranking">
      <Lines />
      <table>
        <thead>
          <tr>
            {Array.from({ length: 5 }, (_, i) => (
              <th key={i}>
                <span className="placeholder" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }, (_, i) => (
            <tr key={i}>
              <td>
                <span className="placeholder" />
              </td>
              <th>
                <div className="loadingPlayer">
                  <span className="placeholder avatar" />
                  <Lines />
                </div>
              </th>
              <td>
                <span className="placeholder" />
              </td>
              <td>
                <span className="placeholder" />
              </td>
              <td>
                <span className="placeholder" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function ProfileSkeleton() {
  return (
    <article className="playerView">
      <div className="playerPanel">
        <div className="levelCard">
          <span className="placeholder" />
          <span className="placeholder" />
          <Lines />
        </div>
        <div className="playerStats">
          {[0, 1, 2, 3].map((i) => (
            <Lines key={i} />
          ))}
        </div>
      </div>
      <section className="cabinet">
        <div className="sectionTitle">
          <span className="placeholder" />
        </div>
        <div className="awardGrid">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="medal" key={i}>
              <span className="placeholder avatar" />
              <Lines />
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}

const skeletons = {
  turnos: TurnSkeleton,
  jugadores: PlayersSkeleton,
  historial: HistorySkeleton,
  ranking: RankingSkeleton,
  perfil: ProfileSkeleton,
};

export default function LoadingView({ view }) {
  const Skeleton = skeletons[view];
  return (
    <>
      <div className="heading">
        <h1 role="status">Cargando {view}…</h1>
      </div>
      <div className="loadingView" aria-hidden="true">
        <Skeleton />
      </div>
    </>
  );
}

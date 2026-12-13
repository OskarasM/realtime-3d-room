import { Band } from '../ui/Band'
import { More } from '../ui/More'
import { InstallCommand } from '../chrome'
import { REPO_URL, SOURCE } from '../site'

export function Run() {
  return (
    <Band
      id="run"
      mark="MIT licence"
      title="Run your own copy"
      lede={
        <>
          The code is free to use. You need Node and a Supabase project, and the free plan is enough.{' '}
          <a href={`${REPO_URL}#run-it-yourself`}>The README has the full setup</a>.
        </>
      }
    >
      <div className="commands">
        <InstallCommand command={`git clone ${REPO_URL}`} id="clone-command" />
        <InstallCommand command="npm install && npm run dev" id="dev-command" />
      </div>

      <More label="Check the numbers on this page">
        <p>
          Every figure here came from a script in the repository, and the output is committed beside
          it. Both scripts send a lot of messages on purpose, so use a project you do not mind rate
          limiting, and expect different milliseconds.
        </p>
        <div className="commands">
          <InstallCommand command="npm run spike" id="spike-command" />
          <InstallCommand command="npm run record" id="record-command" />
        </div>
        <p>
          The first measures round trips, send rates, the Presence limit and a full room. The second
          makes the two recordings this page replays. My results are in{' '}
          <a href={SOURCE('spike/RESULTS.md')}>spike/RESULTS.md</a>.
        </p>
      </More>
    </Band>
  )
}

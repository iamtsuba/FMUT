Batterie de tests du mode solo (moteur testé en local avec une fausse base en mémoire).
    cd tests/solo && cp ../../supabase/functions/supermanager-engine/index.ts index.ts && sed -i 's#npm:@supabase/supabase-js@2#@supabase/supabase-js#' index.ts
    echo 'export { handle, botRun, BOTS, botPlan, evalOffer, loanEval, bestXI, dealGain, loanGains, botLoanProposals };' >> index.ts
    npx esbuild index.ts --bundle --format=esm --alias:@supabase/supabase-js=./fake.js --outfile=out.mjs
    node unit.mjs; node battery1.mjs; node battery2.mjs

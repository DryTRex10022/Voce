export const initUsage =
  "CREATE TABLE IF NOT EXISTS voce_usage(owner TEXT,day TEXT,n INTEGER DEFAULT 0,tokens INTEGER DEFAULT 0,recent INTEGER DEFAULT 0,window_start INTEGER DEFAULT 0,blocked INTEGER DEFAULT 0,lease INTEGER DEFAULT 0,errors TEXT DEFAULT '[]',PRIMARY KEY(owner,day))"
export const reserveRequest =
  'UPDATE voce_usage SET n=n+1 WHERE owner=? AND day=? AND n<? AND tokens<172000 AND blocked<=?'
export const lockMeter = 'UPDATE voce_usage SET lease=? WHERE owner=? AND day=? AND lease<?'
export const logFailure =
  "UPDATE voce_usage SET errors=json_insert(case when json_array_length(errors)>=10 then json_remove(errors,'$[0]') else errors end,'$[#]',?) ,blocked=max(blocked,?) WHERE owner=? AND day=?"

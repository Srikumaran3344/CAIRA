// Both Node SQLite and Cloudflare SQLite expose this small synchronous adapter.
export class ResearchStore {
  constructor(sql) {
    this.sql=sql;
    sql.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS records (seq INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL)');
    sql.exec('CREATE INDEX IF NOT EXISTS records_lookup ON records(run,kind,seq)');
  }
  load(){const row=this.sql.rows('SELECT body FROM state WHERE id=1')[0];return row?JSON.parse(row.body):null;}
  hasRun(id){return this.sql.rows("SELECT seq FROM records WHERE run=? AND kind='run' LIMIT 1",id).length>0;}
  deleteHistory(run,state){this.sql.transaction(()=>{if(run===null)this.sql.exec('DELETE FROM records');else this.sql.exec('DELETE FROM records WHERE run=?',run);this.sql.exec('INSERT INTO state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',JSON.stringify(state));});}
  graph(run,after=0){return this.sql.rows("SELECT seq,json_extract(body,'$.id') AS id,json_extract(body,'$.parent') AS parent,json_extract(body,'$.title') AS title,json_extract(body,'$.status') AS status,json_extract(body,'$.cycle') AS cycle FROM records WHERE run=? AND kind='branch' AND seq>? ORDER BY seq LIMIT 500",run,after);}
  branch(run,id){const row=this.sql.rows("SELECT body FROM records WHERE run=? AND kind='branch' AND json_extract(body,'$.id')=? LIMIT 1",run,id)[0];return row?JSON.parse(row.body):null;}
  commit(state,records=[]) {
    this.sql.transaction(()=>{this.sql.exec('INSERT INTO state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',JSON.stringify(state));for(const r of records)this.sql.exec('INSERT INTO records(run,kind,body) VALUES(?,?,?)',state.id,r.kind,JSON.stringify(r.data));});
  }
  list(run,kind,limit=100,before=Number.MAX_SAFE_INTEGER){return this.sql.rows('SELECT seq,body FROM records WHERE run=? AND kind=? AND seq<? ORDER BY seq DESC LIMIT ?',run,kind,before,limit).reverse().map(r=>({seq:r.seq,...JSON.parse(r.body)}));}
  export(run){return this.sql.rows('SELECT seq,kind,body FROM records WHERE run=? ORDER BY seq',run).map(r=>({seq:r.seq,kind:r.kind,...JSON.parse(r.body)}));}
  runs(){return this.sql.rows("SELECT run,body FROM records WHERE kind='run' ORDER BY seq DESC LIMIT 100").map(r=>({id:r.run,...JSON.parse(r.body)}));}
}

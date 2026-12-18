// The three native editors share the pinned AgentLoop. Keep this adapter
// mechanical. Authorization and outcome decisions live in src/office-run.ts.
export function withOfficeRun(file,source,replace){
  if(!file.endsWith('/packages/agent-core/src/loop.ts'))return source
  const change=(a,b)=>{source=replace(source,a,b)}
  change('  private startTurn(retriesUsed = 0): void {',`  private zxRun
  private zxModelTurn?: string
  private startTurn(retriesUsed = 0): void {`)
  change('    this.running = true',`    this.running = true
    this.zxModelTurn=this.options.zxEditor==='sheets'||this.options.zxEditor==='slides'?crypto.randomUUID():undefined
    this.zxRun=this.options.zxOffice?.begin(this.options.zxEditor,instruction)`)
  change('          messages: [...this.history],','          zxModelTurn: this.zxModelTurn,\n          messages: [...this.history],')
  change('            this.options.skill.systemPrompt +',`            this.options.skill.systemPrompt + (this.zxRun?.system??'') +`)
  change('tools: this.finalizing ? [] : this.options.skill.tools,',
    'tools: this.finalizing ? [] : this.zxRun ? this.zxRun.offer(this.options.skill.tools) : this.options.skill.tools,')
  change('          skill.executeTool(call, this.abortController?.signal),',`          this.zxRun
            ? this.zxRun.execute(call,()=>skill.tools,this.abortController?.signal,()=>skill.executeTool(call,this.abortController?.signal))
            : skill.executeTool(call, this.abortController?.signal),`)
  change('      const execution = raced','      const execution = raced\n      this.zxRun?.record(execution)')
  change('      this.dropTurnLimitNote()\n      // Models often',`      this.dropTurnLimitNote()
      if(this.zxRun){
        const verified=this.zxRun.finish(this.turnText,this.cancelled?'cancelled':this.finalizing||this.turnStopReason==='max_tokens'?'limited':'done')
        if(verified!==this.turnText){
          this.turnText=verified
          events?.onText?.(verified)
        }
      }
      // Models often`)
  const end='this.running = false'
  if(!source.includes(end))throw Error('Missing agent termination boundary')
  return source.replaceAll(end,"this.zxRun?.finish('',this.cancelled?'cancelled':'failed'); this.running = false")
}

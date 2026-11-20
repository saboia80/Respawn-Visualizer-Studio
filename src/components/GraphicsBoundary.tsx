import { Component, Fragment } from 'react'
import type { ReactNode } from 'react'

export default class GraphicsBoundary extends Component<{children: ReactNode}, {failed: boolean; generation: number}> {
  state = { failed: false, generation: 0 }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <div role="alert" style={{position:'absolute',inset:0,padding:20,background:'#171021',color:'white'}}>Graphics preview unavailable. Project settings are preserved. <button onClick={()=>this.setState(state=>({failed:false,generation:state.generation+1}))}>Retry graphics</button></div>
    return <Fragment key={this.state.generation}>{this.props.children}</Fragment>
  }
}

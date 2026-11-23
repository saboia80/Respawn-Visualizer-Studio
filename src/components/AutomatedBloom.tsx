import { wrapEffect } from '@react-three/postprocessing'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { ComponentProps } from 'react'
import type { Bloom } from '@react-three/postprocessing'
import { BloomEffect, BlendFunction } from 'postprocessing'
import { glowGain } from '../glowAutomation'

export class ScheduledBloomEffect extends BloomEffect {
  override update(...args: Parameters<BloomEffect['update']>) {
    // Intensity zero contributes no halo. Reuse the targets and skip luminance/blur
    // work entirely; the composer still renders the underlying scene normally.
    if (this.intensity > 0) super.update(...args)
  }
}
const ScheduledBloom = wrapEffect(ScheduledBloomEffect)
export default function AutomatedBloom({intensity=1,blendFunction=BlendFunction.ADD,...props}:ComponentProps<typeof Bloom>) {
  const effect=useRef<ScheduledBloomEffect>(null)
  const args=useMemo<[ConstructorParameters<typeof BloomEffect>[0]]>(()=>[props],[props.luminanceThreshold,props.luminanceSmoothing,props.mipmapBlur,props.radius,props.levels,props.resolutionScale,props.resolutionX,props.resolutionY])
  useFrame(({gl}) => {
    const gain=glowGain('bloom')
    if(effect.current) effect.current.intensity=intensity*gain
    if(gl.domElement.dataset.bloomGain!==String(gain))gl.domElement.dataset.bloomGain=String(gain)
  })
  return <ScheduledBloom args={args} blendFunction={blendFunction} intensity={intensity} ref={effect}/>
}

import trainingSmall from '@/assets/atmosphere/training-editorial-640.webp'
import trainingLarge from '@/assets/atmosphere/training-editorial-1280.webp'

export function TrainingPhoto({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <img src={trainingSmall} srcSet={`${trainingSmall} 640w, ${trainingLarge} 1280w`}
      sizes="(max-width: 700px) 100vw, 650px" width={1280} height={853}
      alt="" decoding="async" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
      className={className} />
  )
}

'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { RiDashboardLine, RiFileEditLine, RiHistoryLine, RiTwitterXLine, RiSendPlaneLine, RiMenuLine, RiCloseLine, RiSearchLine, RiCalendarLine, RiCheckLine, RiTimeLine, RiArrowRightLine, RiSparklingLine, RiEditLine, RiArrowDownSLine, RiArrowUpSLine, RiFilterLine } from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

// --- Constants ---
const CONTENT_TEAM_MANAGER_ID = '699879e54f3283889d70aaae'
const POST_SCHEDULER_AGENT_ID = '699879e63b5c6c0ee55ea2e1'

// --- Types ---
interface SocialPost {
  variation: string
  text: string
  character_count: number
  selected: boolean
  posted: boolean
  tweet_url?: string
  posting_status?: 'idle' | 'posting' | 'success' | 'error'
  posting_message?: string
}

interface VideoScript {
  hook: string
  body: string
  cta: string
}

interface ContentAngle {
  angle_title: string
  trending_reason: string
  social_posts: SocialPost[]
  video_script: VideoScript
}

interface Campaign {
  id: string
  topic: string
  research_summary: string
  angles: ContentAngle[]
  created_at: string
  status: 'draft' | 'scheduled' | 'published'
  post_count: number
}

type ScreenType = 'dashboard' | 'review' | 'history'

// --- Helpers ---
function generateId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36)
}

function extractManagerResponse(result: any) {
  try {
    let data = result?.response?.result
    if (typeof data === 'string') {
      try { data = JSON.parse(data) } catch { /* keep as-is */ }
    }
    if (data?.result && typeof data.result === 'object') {
      data = data.result
    }
    if (data?.angles && Array.isArray(data.angles)) {
      return data
    }
    if (data?.content && data.content?.angles) {
      return data.content
    }
    const rawResponse = result?.raw_response
    if (rawResponse && typeof rawResponse === 'string') {
      try {
        const parsed = JSON.parse(rawResponse)
        if (parsed?.result?.angles) return parsed.result
        if (parsed?.angles) return parsed
      } catch { /* ignore */ }
    }
    return data
  } catch {
    return null
  }
}

function extractPostResult(result: any) {
  try {
    let data = result?.response?.result
    if (typeof data === 'string') {
      try { data = JSON.parse(data) } catch { /* keep as-is */ }
    }
    if (data?.posting_result) return data.posting_result
    if (data?.result?.posting_result) return data.result.posting_result
    if (data?.status) return data
    return data
  } catch {
    return null
  }
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- Sample Data ---
function getSampleCampaigns(): Campaign[] {
  return [
    {
      id: 'sample-1',
      topic: 'AI in Healthcare',
      research_summary: 'Artificial intelligence is transforming healthcare through predictive diagnostics, personalized treatment plans, and operational efficiency. Key trends include FDA-approved AI diagnostic tools, integration with electronic health records, and growing investment in AI-powered drug discovery. Public sentiment shows cautious optimism with privacy concerns remaining a key discussion point.',
      angles: [
        {
          angle_title: 'AI Diagnostics Revolution',
          trending_reason: 'FDA recently approved 5 new AI diagnostic tools this quarter',
          social_posts: [
            { variation: 'A', text: 'AI is reading X-rays faster and more accurately than ever. The FDA just approved 5 new AI diagnostic tools this quarter alone. Healthcare is being redefined.\n\nThe future of medicine is algorithmic.', character_count: 198, selected: false, posted: false },
            { variation: 'B', text: 'Imagine getting a diagnosis in minutes, not weeks. AI diagnostic tools are making this a reality. With 5 new FDA approvals this quarter, the revolution is here.\n\n#HealthTech #AI', character_count: 182, selected: false, posted: false },
            { variation: 'C', text: 'Doctors + AI = Better outcomes for patients.\n\nNew AI tools can detect diseases earlier, predict complications, and personalize treatment. The healthcare industry will never be the same.', character_count: 189, selected: false, posted: false },
          ],
          video_script: {
            hook: 'What if I told you AI can now diagnose diseases faster than your doctor?',
            body: 'This quarter, the FDA approved 5 new AI-powered diagnostic tools. These systems analyze medical images, lab results, and patient history in seconds. Studies show they match or exceed specialist accuracy in areas like radiology and pathology. Hospitals using these tools report 40% faster diagnosis times.',
            cta: 'Follow for more insights on how AI is reshaping healthcare. Drop a comment -- would you trust an AI with your diagnosis?',
          },
        },
        {
          angle_title: 'Privacy in AI Health Data',
          trending_reason: 'Major data breach at health tech company sparked national debate',
          social_posts: [
            { variation: 'A', text: 'Your health data is the new gold. As AI systems process millions of patient records, who is protecting your privacy?\n\nThe conversation we need to have about AI in healthcare starts with data rights.', character_count: 205, selected: false, posted: false },
            { variation: 'B', text: 'AI needs data to save lives. But at what cost to your privacy?\n\nAfter a major health tech breach exposed millions of records, it is time to rethink how we handle medical AI data. #DataPrivacy #HealthAI', character_count: 211, selected: false, posted: false },
          ],
          video_script: {
            hook: 'Your medical records might be training an AI right now -- and you probably do not even know it.',
            body: 'AI in healthcare relies on massive datasets. But recent breaches have exposed how vulnerable this data can be. We need robust frameworks that balance innovation with patient privacy. Some companies are pioneering federated learning, where AI trains on data without it ever leaving the hospital.',
            cta: 'What do you think -- should patients have to opt in before their data trains AI? Share your thoughts below.',
          },
        },
      ],
      created_at: '2026-02-19T14:30:00Z',
      status: 'draft',
      post_count: 5,
    },
    {
      id: 'sample-2',
      topic: 'Sustainable Fashion Trends 2026',
      research_summary: 'The sustainable fashion market is projected to reach $15B by end of 2026. Key drivers include Gen Z demand for transparency, circular fashion platforms, and biodegradable fabric innovations.',
      angles: [
        {
          angle_title: 'Circular Fashion Economy',
          trending_reason: 'Major brands launching resale platforms',
          social_posts: [
            { variation: 'A', text: 'The future of fashion is circular. Major brands are launching resale platforms, and consumers are embracing pre-loved clothing like never before.\n\nSustainability is not a trend -- it is the new standard.', character_count: 201, selected: false, posted: false },
          ],
          video_script: {
            hook: 'What if every piece of clothing you owned could have a second life?',
            body: 'Circular fashion is reshaping the industry. From brand-certified resale to biodegradable fabrics, the $15B sustainable fashion market is proving that style and sustainability can coexist.',
            cta: 'Follow for daily insights on sustainable living. Which brand do you think leads in sustainability?',
          },
        },
      ],
      created_at: '2026-02-18T09:15:00Z',
      status: 'scheduled',
      post_count: 1,
    },
    {
      id: 'sample-3',
      topic: 'Remote Work Productivity',
      research_summary: 'Studies show hybrid workers report 12% higher productivity. Asynchronous communication tools and AI meeting summarizers are the most adopted new tools in 2026.',
      angles: [
        {
          angle_title: 'Async-First Culture',
          trending_reason: 'Top tech companies eliminating mandatory meetings',
          social_posts: [
            { variation: 'A', text: 'The best meeting is the one that never happened.\n\nTop tech companies are going async-first, replacing real-time meetings with recorded updates and written briefs. Productivity is up 12%.', character_count: 191, selected: false, posted: false },
          ],
          video_script: {
            hook: 'What if you could get back 10 hours a week by eliminating unnecessary meetings?',
            body: 'The async revolution is here. Companies that shifted to written-first communication report higher output, better documentation, and happier employees.',
            cta: 'Try going meeting-free for one day this week and see the difference. Let me know how it goes!',
          },
        },
      ],
      created_at: '2026-02-15T11:45:00Z',
      status: 'published',
      post_count: 1,
    },
  ]
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sub-components ---

function StatusBadge({ status }: { status: string }) {
  if (status === 'draft') {
    return <Badge variant="secondary" className="text-xs font-sans bg-muted text-muted-foreground">Draft</Badge>
  }
  if (status === 'scheduled') {
    return <Badge className="text-xs font-sans bg-[hsl(36,60%,31%)] text-[hsl(35,20%,95%)]">Scheduled</Badge>
  }
  if (status === 'published') {
    return <Badge className="text-xs font-sans bg-green-800 text-green-100">Published</Badge>
  }
  return <Badge variant="secondary" className="text-xs font-sans">{status}</Badge>
}

function AppSidebar({ currentScreen, onNavigate, sidebarOpen, onToggleSidebar, activeAgentId }: {
  currentScreen: ScreenType
  onNavigate: (s: ScreenType) => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
  activeAgentId: string | null
}) {
  const navItems: { screen: ScreenType; label: string; icon: React.ReactNode }[] = [
    { screen: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
    { screen: 'review', label: 'Content Review', icon: <RiFileEditLine className="w-5 h-5" /> },
    { screen: 'history', label: 'Campaign History', icon: <RiHistoryLine className="w-5 h-5" /> },
  ]

  return (
    <div className={`${sidebarOpen ? 'w-64' : 'w-16'} transition-all duration-300 flex-shrink-0 border-r border-border flex flex-col h-screen sticky top-0`} style={{ backgroundColor: 'hsl(20, 28%, 6%)' }}>
      <div className="flex items-center justify-between p-4 h-16">
        {sidebarOpen && (
          <h1 className="font-serif text-xl font-bold tracking-wide" style={{ color: 'hsl(36, 60%, 31%)' }}>
            ContentForge
          </h1>
        )}
        <button onClick={onToggleSidebar} className="p-2 rounded-md hover:bg-secondary transition-colors text-foreground">
          {sidebarOpen ? <RiCloseLine className="w-5 h-5" /> : <RiMenuLine className="w-5 h-5" />}
        </button>
      </div>
      <Separator className="bg-border" />
      <nav className="flex-1 py-4 px-2 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.screen}
            onClick={() => onNavigate(item.screen)}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-md transition-all duration-200 text-sm ${currentScreen === item.screen ? 'shadow-md' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
            style={currentScreen === item.screen ? { backgroundColor: 'hsl(36, 60%, 31%)', color: 'hsl(35, 20%, 95%)' } : undefined}
          >
            {item.icon}
            {sidebarOpen && <span className="font-sans">{item.label}</span>}
          </button>
        ))}
      </nav>
      {sidebarOpen && (
        <div className="p-3 border-t border-border">
          <div className="space-y-2 px-2">
            <p className="text-xs text-muted-foreground font-sans tracking-wide uppercase">Agents</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${activeAgentId === CONTENT_TEAM_MANAGER_ID ? 'animate-pulse' : ''}`} style={{ backgroundColor: 'hsl(36, 60%, 31%)' }} />
                <span className="text-xs text-muted-foreground font-sans">Content Manager</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${activeAgentId === POST_SCHEDULER_AGENT_ID ? 'animate-pulse' : ''}`} style={{ backgroundColor: 'hsl(36, 60%, 31%)' }} />
                <span className="text-xs text-muted-foreground font-sans">Post Scheduler</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64 bg-muted" />
      <Card className="bg-card border-border shadow-md">
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-6 w-48 bg-muted" />
          <Skeleton className="h-4 w-full bg-muted" />
          <Skeleton className="h-4 w-3/4 bg-muted" />
          <Skeleton className="h-4 w-5/6 bg-muted" />
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((n) => (
          <Card key={n} className="bg-card border-border shadow-md">
            <CardContent className="p-6 space-y-3">
              <Skeleton className="h-5 w-40 bg-muted" />
              <Skeleton className="h-24 w-full bg-muted" />
              <Skeleton className="h-4 w-32 bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function DashboardScreen({ topic, setTopic, onGenerate, isGenerating, campaigns, onNavigate, setCurrentCampaign }: {
  topic: string
  setTopic: (v: string) => void
  onGenerate: () => void
  isGenerating: boolean
  campaigns: Campaign[]
  onNavigate: (s: ScreenType) => void
  setCurrentCampaign: (c: Campaign) => void
}) {
  const recentCampaigns = campaigns.slice(0, 6)

  return (
    <div className="space-y-8">
      <Card className="bg-card border-border shadow-md">
        <CardContent className="p-8">
          <div className="max-w-2xl mx-auto text-center space-y-6">
            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-bold tracking-wide text-foreground">Create Your Next Campaign</h2>
              <p className="text-muted-foreground font-sans leading-relaxed">Enter a topic or niche and let AI research trends, draft social posts, and write video scripts for you.</p>
            </div>
            <div className="flex gap-3">
              <Input
                placeholder="Enter your content niche or topic..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && topic.trim() && !isGenerating) onGenerate() }}
                className="flex-1 bg-input border-border text-foreground placeholder:text-muted-foreground h-12 text-base"
                disabled={isGenerating}
              />
              <Button
                onClick={onGenerate}
                disabled={isGenerating || !topic.trim()}
                className="h-12 px-6 font-sans shadow-md transition-all duration-200"
                style={{ backgroundColor: 'hsl(36, 60%, 31%)', color: 'hsl(35, 20%, 95%)' }}
              >
                {isGenerating ? (
                  <span className="flex items-center gap-2">
                    <RiSparklingLine className="w-4 h-4 animate-spin" />
                    Generating...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <RiSparklingLine className="w-4 h-4" />
                    Generate Content
                  </span>
                )}
              </Button>
            </div>
            {isGenerating && (
              <p className="text-sm font-sans" style={{ color: 'hsl(36, 60%, 31%)' }}>AI is researching trends, drafting posts, and scripting videos. This may take a minute...</p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg font-semibold tracking-wide text-foreground">Recent Campaigns</h3>
          {recentCampaigns.length > 0 && (
            <Button variant="ghost" onClick={() => onNavigate('history')} className="text-muted-foreground hover:text-foreground text-sm">
              View All <RiArrowRightLine className="ml-1 w-4 h-4" />
            </Button>
          )}
        </div>
        {recentCampaigns.length === 0 ? (
          <Card className="bg-card border-border shadow-md">
            <CardContent className="p-12 text-center">
              <RiSparklingLine className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h4 className="font-serif text-lg font-semibold mb-2 text-foreground">No campaigns yet</h4>
              <p className="text-muted-foreground font-sans leading-relaxed max-w-md mx-auto">
                Enter a topic above to generate your first content campaign. Our AI will research trends, create social posts, and write video scripts.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentCampaigns.map((campaign) => (
              <Card
                key={campaign.id}
                className="bg-card border-border shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer group"
                onClick={() => { setCurrentCampaign(campaign); onNavigate('review') }}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="font-serif text-base tracking-wide text-foreground transition-colors line-clamp-1">
                      {campaign.topic}
                    </CardTitle>
                    <StatusBadge status={campaign.status} />
                  </div>
                  <CardDescription className="font-sans text-xs text-muted-foreground">
                    {new Date(campaign.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center gap-4 text-xs text-muted-foreground font-sans">
                    <span className="flex items-center gap-1">
                      <RiFileEditLine className="w-3.5 h-3.5" />
                      {campaign.post_count} posts
                    </span>
                    <span className="flex items-center gap-1">
                      <RiTimeLine className="w-3.5 h-3.5" />
                      {Array.isArray(campaign?.angles) ? campaign.angles.length : 0} angles
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ContentReviewScreen({ campaign, setCampaign, onPostToTwitter, isPosting, postingStatus }: {
  campaign: Campaign | null
  setCampaign: (c: Campaign) => void
  onPostToTwitter: () => void
  isPosting: boolean
  postingStatus: string
}) {
  const [expandedScripts, setExpandedScripts] = useState<Record<number, boolean>>({})

  if (!campaign) {
    return (
      <Card className="bg-card border-border shadow-md">
        <CardContent className="p-12 text-center">
          <RiFileEditLine className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h4 className="font-serif text-lg font-semibold mb-2 text-foreground">No Content to Review</h4>
          <p className="text-muted-foreground font-sans leading-relaxed max-w-md mx-auto">
            Generate content from the Dashboard first, then come here to review, edit, and schedule your posts.
          </p>
        </CardContent>
      </Card>
    )
  }

  const toggleScript = (idx: number) => {
    setExpandedScripts((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  const updatePostText = (angleIdx: number, postIdx: number, newText: string) => {
    const updated = { ...campaign }
    const angles = Array.isArray(updated.angles) ? [...updated.angles] : []
    if (angles[angleIdx]) {
      const posts = Array.isArray(angles[angleIdx].social_posts) ? [...angles[angleIdx].social_posts] : []
      if (posts[postIdx]) {
        posts[postIdx] = { ...posts[postIdx], text: newText, character_count: newText.length }
        angles[angleIdx] = { ...angles[angleIdx], social_posts: posts }
      }
    }
    updated.angles = angles
    setCampaign(updated)
  }

  const togglePostSelection = (angleIdx: number, postIdx: number) => {
    const updated = { ...campaign }
    const angles = Array.isArray(updated.angles) ? [...updated.angles] : []
    if (angles[angleIdx]) {
      const posts = Array.isArray(angles[angleIdx].social_posts) ? [...angles[angleIdx].social_posts] : []
      if (posts[postIdx]) {
        posts[postIdx] = { ...posts[postIdx], selected: !posts[postIdx].selected }
        angles[angleIdx] = { ...angles[angleIdx], social_posts: posts }
      }
    }
    updated.angles = angles
    setCampaign(updated)
  }

  const updateScript = (angleIdx: number, field: 'hook' | 'body' | 'cta', value: string) => {
    const updated = { ...campaign }
    const angles = Array.isArray(updated.angles) ? [...updated.angles] : []
    if (angles[angleIdx]) {
      const script = { ...(angles[angleIdx].video_script || { hook: '', body: '', cta: '' }) }
      script[field] = value
      angles[angleIdx] = { ...angles[angleIdx], video_script: script }
    }
    updated.angles = angles
    setCampaign(updated)
  }

  const selectedCount = Array.isArray(campaign?.angles)
    ? campaign.angles.reduce((acc, angle) => {
        const posts = Array.isArray(angle?.social_posts) ? angle.social_posts : []
        return acc + posts.filter((p) => p?.selected).length
      }, 0)
    : 0

  return (
    <div className="space-y-6 pb-28">
      {/* Trend Insights Banner */}
      <Card className="bg-muted border-border shadow-md">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <RiSearchLine className="w-5 h-5 mt-0.5 flex-shrink-0" style={{ color: 'hsl(36, 60%, 31%)' }} />
            <div className="space-y-2 flex-1">
              <h3 className="font-serif text-base font-semibold tracking-wide text-foreground">Trend Insights: {campaign?.topic ?? ''}</h3>
              <div className="text-sm text-muted-foreground font-sans leading-relaxed">
                {renderMarkdown(campaign?.research_summary ?? '')}
              </div>
              {Array.isArray(campaign?.angles) && campaign.angles.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {campaign.angles.map((angle, i) => (
                    <Badge key={i} variant="secondary" className="text-xs font-sans bg-secondary text-secondary-foreground">
                      {angle?.angle_title ?? `Angle ${i + 1}`}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content by Angle */}
      {Array.isArray(campaign?.angles) && campaign.angles.map((angle, angleIdx) => (
        <div key={angleIdx} className="space-y-4">
          <div className="space-y-1">
            <h3 className="font-serif text-lg font-semibold tracking-wide text-foreground">{angle?.angle_title ?? `Angle ${angleIdx + 1}`}</h3>
            <p className="text-sm text-muted-foreground font-sans leading-relaxed flex items-center gap-1.5">
              <RiTimeLine className="w-3.5 h-3.5" style={{ color: 'hsl(36, 60%, 31%)' }} />
              {angle?.trending_reason ?? ''}
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Social Posts */}
            <div className="space-y-4">
              <h4 className="font-sans text-sm font-medium text-muted-foreground uppercase tracking-wider">Social Posts</h4>
              {Array.isArray(angle?.social_posts) && angle.social_posts.length > 0 ? (
                <Tabs defaultValue="0" className="w-full">
                  <TabsList className="bg-secondary">
                    {angle.social_posts.map((post, postIdx) => (
                      <TabsTrigger key={postIdx} value={String(postIdx)} className="text-xs font-sans">
                        {post?.variation ?? `Var ${postIdx + 1}`}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {angle.social_posts.map((post, postIdx) => (
                    <TabsContent key={postIdx} value={String(postIdx)}>
                      <Card className="bg-card border-border shadow-md">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Checkbox
                                checked={post?.selected ?? false}
                                onCheckedChange={() => togglePostSelection(angleIdx, postIdx)}
                                className="border-border"
                              />
                              <span className="text-xs text-muted-foreground font-sans">Select for posting</span>
                            </div>
                            {post?.posting_status === 'success' && (
                              <Badge className="text-xs bg-green-800 text-green-100">
                                <RiCheckLine className="w-3 h-3 mr-1" /> Posted
                              </Badge>
                            )}
                            {post?.posting_status === 'posting' && (
                              <Badge className="text-xs" style={{ backgroundColor: 'hsl(36, 60%, 31%)', color: 'hsl(35, 20%, 95%)' }}>
                                <RiSendPlaneLine className="w-3 h-3 mr-1 animate-pulse" /> Posting...
                              </Badge>
                            )}
                            {post?.posting_status === 'error' && (
                              <Badge variant="destructive" className="text-xs">Error</Badge>
                            )}
                          </div>
                          <Textarea
                            value={post?.text ?? ''}
                            onChange={(e) => updatePostText(angleIdx, postIdx, e.target.value)}
                            className="min-h-[120px] bg-input border-border text-foreground font-sans text-sm leading-relaxed resize-none"
                          />
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-sans ${(post?.character_count ?? 0) > 280 ? 'text-red-400' : 'text-muted-foreground'}`}>
                              {post?.character_count ?? 0} / 280 characters
                            </span>
                            {post?.tweet_url && (
                              <a href={post.tweet_url} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline font-sans flex items-center gap-1" style={{ color: 'hsl(36, 60%, 31%)' }}>
                                View Tweet <RiArrowRightLine className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          {post?.posting_message && (
                            <p className={`text-xs font-sans ${post.posting_status === 'error' ? 'text-red-400' : 'text-muted-foreground'}`}>
                              {post.posting_message}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </TabsContent>
                  ))}
                </Tabs>
              ) : (
                <Card className="bg-card border-border shadow-md">
                  <CardContent className="p-6 text-center text-muted-foreground text-sm font-sans">
                    No social posts generated for this angle.
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right: Video Script */}
            <div className="space-y-4">
              <h4 className="font-sans text-sm font-medium text-muted-foreground uppercase tracking-wider">Video Script</h4>
              <Card className="bg-card border-border shadow-md">
                <CardContent className="p-0">
                  <button
                    onClick={() => toggleScript(angleIdx)}
                    className="w-full flex items-center justify-between p-4 text-left hover:bg-secondary/50 transition-colors"
                  >
                    <span className="font-sans text-sm font-medium text-foreground">Script for: {angle?.angle_title ?? ''}</span>
                    {expandedScripts[angleIdx] ? (
                      <RiArrowUpSLine className="w-5 h-5 text-muted-foreground" />
                    ) : (
                      <RiArrowDownSLine className="w-5 h-5 text-muted-foreground" />
                    )}
                  </button>
                  {expandedScripts[angleIdx] && (
                    <div className="px-4 pb-4 space-y-4 border-t border-border">
                      <div className="space-y-2 pt-4">
                        <label className="text-xs font-sans uppercase tracking-wider font-medium" style={{ color: 'hsl(36, 60%, 31%)' }}>Hook</label>
                        <Textarea
                          value={angle?.video_script?.hook ?? ''}
                          onChange={(e) => updateScript(angleIdx, 'hook', e.target.value)}
                          className="min-h-[60px] bg-input border-border text-foreground font-sans text-sm leading-relaxed resize-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-sans uppercase tracking-wider font-medium" style={{ color: 'hsl(36, 60%, 31%)' }}>Body</label>
                        <Textarea
                          value={angle?.video_script?.body ?? ''}
                          onChange={(e) => updateScript(angleIdx, 'body', e.target.value)}
                          className="min-h-[100px] bg-input border-border text-foreground font-sans text-sm leading-relaxed resize-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-sans uppercase tracking-wider font-medium" style={{ color: 'hsl(36, 60%, 31%)' }}>Call to Action</label>
                        <Textarea
                          value={angle?.video_script?.cta ?? ''}
                          onChange={(e) => updateScript(angleIdx, 'cta', e.target.value)}
                          className="min-h-[60px] bg-input border-border text-foreground font-sans text-sm leading-relaxed resize-none"
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
          {angleIdx < (Array.isArray(campaign?.angles) ? campaign.angles.length : 0) - 1 && <Separator className="bg-border my-2" />}
        </div>
      ))}

      {/* Bottom Sticky Bar */}
      {campaign && (
        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground font-sans">
                {selectedCount} post{selectedCount !== 1 ? 's' : ''} selected
              </span>
              {postingStatus && (
                <span className="text-sm font-sans" style={{ color: 'hsl(36, 60%, 31%)' }}>{postingStatus}</span>
              )}
            </div>
            <Button
              onClick={onPostToTwitter}
              disabled={isPosting || selectedCount === 0}
              className="px-6 font-sans shadow-md transition-all duration-200"
              style={{ backgroundColor: 'hsl(36, 60%, 31%)', color: 'hsl(35, 20%, 95%)' }}
            >
              {isPosting ? (
                <span className="flex items-center gap-2">
                  <RiSendPlaneLine className="w-4 h-4 animate-pulse" />
                  Posting...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <RiTwitterXLine className="w-4 h-4" />
                  Post to Twitter
                </span>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function CampaignHistoryScreen({ campaigns, onNavigate, setCurrentCampaign }: {
  campaigns: Campaign[]
  onNavigate: (s: ScreenType) => void
  setCurrentCampaign: (c: Campaign) => void
}) {
  const [filter, setFilter] = useState<string>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (filter === 'all') return campaigns
    return campaigns.filter((c) => c.status === filter)
  }, [campaigns, filter])

  if (campaigns.length === 0) {
    return (
      <Card className="bg-card border-border shadow-md">
        <CardContent className="p-12 text-center">
          <RiHistoryLine className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h4 className="font-serif text-lg font-semibold mb-2 text-foreground">No Campaign History</h4>
          <p className="text-muted-foreground font-sans leading-relaxed max-w-md mx-auto">
            Generated campaigns will appear here. Head to the Dashboard to create your first campaign.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold tracking-wide text-foreground">All Campaigns</h3>
        <div className="flex items-center gap-2">
          <RiFilterLine className="w-4 h-4 text-muted-foreground" />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40 bg-input border-border text-foreground text-sm font-sans">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border">
              <SelectItem value="all" className="text-sm font-sans">All Statuses</SelectItem>
              <SelectItem value="draft" className="text-sm font-sans">Draft</SelectItem>
              <SelectItem value="scheduled" className="text-sm font-sans">Scheduled</SelectItem>
              <SelectItem value="published" className="text-sm font-sans">Published</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((campaign) => (
          <Card key={campaign.id} className="bg-card border-border shadow-md">
            <CardContent className="p-0">
              <button
                onClick={() => setExpandedId(expandedId === campaign.id ? null : campaign.id)}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors"
              >
                <div className="flex items-center gap-6 flex-1 min-w-0">
                  <div className="flex-1 min-w-0">
                    <p className="font-serif text-base font-semibold tracking-wide text-foreground truncate">{campaign.topic}</p>
                    <p className="text-xs text-muted-foreground font-sans mt-1">
                      {new Date(campaign.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 flex-shrink-0">
                    <span className="text-xs text-muted-foreground font-sans">{campaign.post_count} posts</span>
                    <StatusBadge status={campaign.status} />
                  </div>
                </div>
                {expandedId === campaign.id ? (
                  <RiArrowUpSLine className="w-5 h-5 text-muted-foreground ml-3 flex-shrink-0" />
                ) : (
                  <RiArrowDownSLine className="w-5 h-5 text-muted-foreground ml-3 flex-shrink-0" />
                )}
              </button>
              {expandedId === campaign.id && (
                <div className="border-t border-border px-5 py-4 space-y-4">
                  <div className="text-sm text-muted-foreground font-sans leading-relaxed">
                    {renderMarkdown(campaign?.research_summary ?? '')}
                  </div>
                  {Array.isArray(campaign?.angles) && campaign.angles.map((angle, i) => (
                    <div key={i} className="space-y-2">
                      <p className="text-sm font-semibold text-foreground font-sans">{angle?.angle_title ?? ''}</p>
                      <p className="text-xs text-muted-foreground font-sans">{angle?.trending_reason ?? ''}</p>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(angle?.social_posts) && angle.social_posts.map((post, j) => (
                          <Card key={j} className="bg-muted border-border flex-1 min-w-[250px]">
                            <CardContent className="p-3">
                              <p className="text-xs text-muted-foreground font-sans whitespace-pre-wrap">{post?.text ?? ''}</p>
                              <div className="flex items-center justify-between mt-2">
                                <span className="text-xs text-muted-foreground">{post?.character_count ?? 0} chars</span>
                                {post?.tweet_url && (
                                  <a href={post.tweet_url} target="_blank" rel="noopener noreferrer" className="text-xs hover:underline" style={{ color: 'hsl(36, 60%, 31%)' }}>
                                    View Tweet
                                  </a>
                                )}
                                {post?.posted && !post?.tweet_url && (
                                  <Badge className="text-xs bg-green-800 text-green-100">Posted</Badge>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <Button
                      variant="ghost"
                      onClick={() => { setCurrentCampaign(campaign); onNavigate('review') }}
                      className="font-sans text-sm"
                      style={{ color: 'hsl(36, 60%, 31%)' }}
                    >
                      <RiEditLine className="w-4 h-4 mr-1" /> Edit Campaign
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// --- Main Page Component ---
export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showSample, setShowSample] = useState(false)
  const [topic, setTopic] = useState('')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [currentCampaign, setCurrentCampaign] = useState<Campaign | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isPosting, setIsPosting] = useState(false)
  const [postingStatus, setPostingStatus] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const displayCampaigns = showSample && campaigns.length === 0 ? getSampleCampaigns() : campaigns

  const handleGenerate = useCallback(async () => {
    if (!topic.trim()) return
    setIsGenerating(true)
    setErrorMessage('')
    setActiveAgentId(CONTENT_TEAM_MANAGER_ID)
    setCurrentScreen('review')
    setCurrentCampaign(null)

    try {
      const result = await callAIAgent(topic, CONTENT_TEAM_MANAGER_ID)

      if (result.success) {
        const parsed = extractManagerResponse(result)

        if (parsed) {
          const angles: ContentAngle[] = Array.isArray(parsed?.angles) ? parsed.angles.map((a: any) => ({
            angle_title: a?.angle_title ?? '',
            trending_reason: a?.trending_reason ?? '',
            social_posts: Array.isArray(a?.social_posts) ? a.social_posts.map((p: any) => ({
              variation: p?.variation ?? '',
              text: p?.text ?? '',
              character_count: p?.character_count ?? (p?.text?.length ?? 0),
              selected: false,
              posted: false,
            })) : [],
            video_script: {
              hook: a?.video_script?.hook ?? '',
              body: a?.video_script?.body ?? '',
              cta: a?.video_script?.cta ?? '',
            },
          })) : []

          const totalPosts = angles.reduce((acc, a) => acc + (Array.isArray(a?.social_posts) ? a.social_posts.length : 0), 0)

          const newCampaign: Campaign = {
            id: generateId(),
            topic: parsed?.topic ?? topic,
            research_summary: parsed?.research_summary ?? '',
            angles,
            created_at: new Date().toISOString(),
            status: 'draft',
            post_count: totalPosts,
          }

          setCurrentCampaign(newCampaign)
          setCampaigns((prev) => [newCampaign, ...prev])
          setTopic('')
        } else {
          setErrorMessage('Could not parse the content response. The agent may have returned an unexpected format.')
          setCurrentScreen('dashboard')
        }
      } else {
        setErrorMessage(result?.error ?? 'Failed to generate content. Please try again.')
        setCurrentScreen('dashboard')
      }
    } catch {
      setErrorMessage('An unexpected error occurred. Please try again.')
      setCurrentScreen('dashboard')
    } finally {
      setIsGenerating(false)
      setActiveAgentId(null)
    }
  }, [topic])

  const handlePostToTwitter = useCallback(async () => {
    if (!currentCampaign) return

    const selectedPosts: { angleIdx: number; postIdx: number; text: string }[] = []
    if (Array.isArray(currentCampaign?.angles)) {
      currentCampaign.angles.forEach((angle, ai) => {
        if (Array.isArray(angle?.social_posts)) {
          angle.social_posts.forEach((post, pi) => {
            if (post?.selected && !post?.posted) {
              selectedPosts.push({ angleIdx: ai, postIdx: pi, text: post.text })
            }
          })
        }
      })
    }

    if (selectedPosts.length === 0) return

    setIsPosting(true)
    setPostingStatus(`Posting 0/${selectedPosts.length}...`)
    setActiveAgentId(POST_SCHEDULER_AGENT_ID)

    let updatedCampaign = { ...currentCampaign }
    let updatedAngles = Array.isArray(updatedCampaign.angles) ? [...updatedCampaign.angles] : []

    for (let i = 0; i < selectedPosts.length; i++) {
      const sp = selectedPosts[i]
      setPostingStatus(`Posting ${i + 1}/${selectedPosts.length}...`)

      // Mark as posting
      if (updatedAngles[sp.angleIdx]) {
        const posts = Array.isArray(updatedAngles[sp.angleIdx].social_posts) ? [...updatedAngles[sp.angleIdx].social_posts] : []
        if (posts[sp.postIdx]) {
          posts[sp.postIdx] = { ...posts[sp.postIdx], posting_status: 'posting' }
          updatedAngles[sp.angleIdx] = { ...updatedAngles[sp.angleIdx], social_posts: posts }
        }
      }
      updatedCampaign = { ...updatedCampaign, angles: updatedAngles }
      setCurrentCampaign({ ...updatedCampaign })

      try {
        const result = await callAIAgent(sp.text, POST_SCHEDULER_AGENT_ID)
        const postResult = extractPostResult(result)

        if (result.success) {
          if (updatedAngles[sp.angleIdx]) {
            const posts = Array.isArray(updatedAngles[sp.angleIdx].social_posts) ? [...updatedAngles[sp.angleIdx].social_posts] : []
            if (posts[sp.postIdx]) {
              posts[sp.postIdx] = {
                ...posts[sp.postIdx],
                posted: true,
                posting_status: 'success',
                tweet_url: postResult?.tweet_url ?? '',
                posting_message: postResult?.message ?? 'Posted successfully',
              }
              updatedAngles[sp.angleIdx] = { ...updatedAngles[sp.angleIdx], social_posts: posts }
            }
          }
        } else {
          if (updatedAngles[sp.angleIdx]) {
            const posts = Array.isArray(updatedAngles[sp.angleIdx].social_posts) ? [...updatedAngles[sp.angleIdx].social_posts] : []
            if (posts[sp.postIdx]) {
              posts[sp.postIdx] = {
                ...posts[sp.postIdx],
                posting_status: 'error',
                posting_message: result?.error ?? 'Failed to post',
              }
              updatedAngles[sp.angleIdx] = { ...updatedAngles[sp.angleIdx], social_posts: posts }
            }
          }
        }
      } catch {
        if (updatedAngles[sp.angleIdx]) {
          const posts = Array.isArray(updatedAngles[sp.angleIdx].social_posts) ? [...updatedAngles[sp.angleIdx].social_posts] : []
          if (posts[sp.postIdx]) {
            posts[sp.postIdx] = {
              ...posts[sp.postIdx],
              posting_status: 'error',
              posting_message: 'Network error while posting',
            }
            updatedAngles[sp.angleIdx] = { ...updatedAngles[sp.angleIdx], social_posts: posts }
          }
        }
      }

      updatedCampaign = { ...updatedCampaign, angles: updatedAngles }
      setCurrentCampaign({ ...updatedCampaign })
    }

    // Update campaign status
    const anySuccess = updatedAngles.some((a) =>
      Array.isArray(a?.social_posts) && a.social_posts.some((p) => p?.posting_status === 'success')
    )
    if (anySuccess) {
      updatedCampaign = { ...updatedCampaign, status: 'scheduled' }
    }
    setCurrentCampaign({ ...updatedCampaign })
    setCampaigns((prev) => prev.map((c) => c.id === updatedCampaign.id ? { ...updatedCampaign } : c))

    setIsPosting(false)
    setPostingStatus(`Done. ${selectedPosts.length} post(s) processed.`)
    setActiveAgentId(null)

    setTimeout(() => setPostingStatus(''), 5000)
  }, [currentCampaign])

  const screenTitles: Record<ScreenType, string> = {
    dashboard: 'Dashboard',
    review: 'Content Review',
    history: 'Campaign History',
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <AppSidebar
          currentScreen={currentScreen}
          onNavigate={setCurrentScreen}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((p) => !p)}
          activeAgentId={activeAgentId}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Header */}
          <header className="h-16 border-b border-border bg-card flex items-center justify-between px-6 flex-shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-lg font-semibold tracking-wide text-foreground">
                {screenTitles[currentScreen]}
              </h2>
              {activeAgentId && (
                <Badge className="text-xs font-sans animate-pulse" style={{ backgroundColor: 'hsl(36, 60%, 31%)', color: 'hsl(35, 20%, 95%)' }}>
                  {activeAgentId === CONTENT_TEAM_MANAGER_ID ? 'Content Manager Active' : 'Post Scheduler Active'}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs text-muted-foreground font-sans">Sample Data</span>
                <button
                  onClick={() => setShowSample((p) => !p)}
                  className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${showSample ? '' : 'bg-muted'}`}
                  style={showSample ? { backgroundColor: 'hsl(36, 60%, 31%)' } : undefined}
                  aria-label="Toggle sample data"
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-foreground transition-transform duration-200 ${showSample ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </label>
            </div>
          </header>

          {/* Content Area */}
          <ScrollArea className="flex-1">
            <main className="p-6 max-w-7xl mx-auto w-full">
              {errorMessage && (
                <Card className="mb-6 border-red-900 shadow-md" style={{ backgroundColor: 'hsl(0, 30%, 10%)' }}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <p className="text-sm text-red-300 font-sans">{errorMessage}</p>
                    <Button variant="ghost" size="sm" onClick={() => setErrorMessage('')} className="text-red-400 hover:text-red-300">
                      <RiCloseLine className="w-4 h-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}

              {currentScreen === 'dashboard' && (
                <DashboardScreen
                  topic={topic}
                  setTopic={setTopic}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                  campaigns={displayCampaigns}
                  onNavigate={setCurrentScreen}
                  setCurrentCampaign={setCurrentCampaign}
                />
              )}

              {currentScreen === 'review' && (
                isGenerating ? (
                  <LoadingSkeleton />
                ) : (
                  <ContentReviewScreen
                    campaign={showSample && !currentCampaign ? getSampleCampaigns()[0] : currentCampaign}
                    setCampaign={(c) => {
                      setCurrentCampaign(c)
                      setCampaigns((prev) => prev.map((x) => x.id === c.id ? c : x))
                    }}
                    onPostToTwitter={handlePostToTwitter}
                    isPosting={isPosting}
                    postingStatus={postingStatus}
                  />
                )
              )}

              {currentScreen === 'history' && (
                <CampaignHistoryScreen
                  campaigns={displayCampaigns}
                  onNavigate={setCurrentScreen}
                  setCurrentCampaign={setCurrentCampaign}
                />
              )}
            </main>
          </ScrollArea>
        </div>
      </div>
    </ErrorBoundary>
  )
}

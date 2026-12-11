import { Tabs } from 'expo-router'
import { AppBar } from '../../ui/AppBar'
import { font, Icon, type IconName } from '../../ui/core'
import { useColors } from '../../ui/theme'

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Funds', icon: 'funds' },
  { name: 'assets', title: 'Assets', icon: 'assets' },
  { name: 'portfolio', title: 'Portfolio', icon: 'portfolio' },
  { name: 'tools', title: 'Tools', icon: 'tools' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
]

export default function TabLayout() {
  const c = useColors()
  return (
    <Tabs
      screenOptions={{
        header: () => <AppBar />,
        sceneStyle: { backgroundColor: c.ink },
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.text3,
        tabBarStyle: { backgroundColor: c.ink, borderTopColor: c.hair },
        tabBarLabelStyle: { fontFamily: font(500), fontSize: 11 },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={22} color={String(color)} /> }} />
      ))}
    </Tabs>
  )
}

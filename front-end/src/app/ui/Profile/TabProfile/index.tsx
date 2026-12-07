import { useState } from "react";
import { Grid3X3, Bookmark, ContactRound } from "lucide-react";
import styles from "./TabProfile.module.scss";
import { User } from "@/types/user.type";
import TabPosts from "./TabPosts";
import TabSaved from "./TabSaved";
import TabTagged from "./TabTagged";

const tabs = [
  { id: 'posts', label: 'Bài viết', Icon: Grid3X3 },
  { id: 'saved', label: 'Đã lưu', Icon: Bookmark },
  { id: 'tagged', label: 'Được gắn thẻ', Icon: ContactRound },
];

export default function TabProfile({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState('posts');
  return <>
    <div className={styles.tabContainer}>
      <div className={styles.tabs} role="tablist" aria-label="Nội dung trang cá nhân">
        {tabs.map(({ id, label, Icon }, index) => <button
          key={id} type="button" role="tab" id={`profile-tab-${id}`}
          aria-label={label} title={label} aria-selected={activeTab === id}
          aria-controls="profile-panel" tabIndex={activeTab === id ? 0 : -1}
          className={`${styles.tab} ${activeTab === id ? styles.activeTab : ''}`}
          onClick={() => setActiveTab(id)}
          onKeyDown={event => {
            const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
            if (next < 0) return;
            event.preventDefault(); setActiveTab(tabs[next].id);
            document.getElementById(`profile-tab-${tabs[next].id}`)?.focus();
          }}
        ><Icon size={26} aria-hidden="true" /></button>)}
      </div>
    </div>
    <div role="tabpanel" id="profile-panel" aria-labelledby={`profile-tab-${activeTab}`}>
      {activeTab === 'posts' && <TabPosts user={user} />}
      {activeTab === 'saved' && <TabSaved />}
      {activeTab === 'tagged' && <TabTagged />}
    </div>
  </>;
}

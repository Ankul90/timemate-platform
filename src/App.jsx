import React, { useState } from 'react';
import {
  Heart, Search, MessageCircle, Clock, ShieldCheck,
  Star, MapPin, ArrowRight, Menu, X, Users,
  CalendarDays, Sparkles
} from 'lucide-react';

const companions = [
  {
    name: 'Aarav',
    age: 24,
    city: 'Delhi',
    price: 499,
    rating: 4.9,
    category: 'Gaming & Fun',
    color: '#dbeafe',
    emoji: '👨🏻'
  },
  {
    name: 'Ananya',
    age: 23,
    city: 'Mumbai',
    price: 599,
    rating: 4.8,
    category: 'Cafe & Conversation',
    color: '#fce7f3',
    emoji: '👩🏻'
  },
  {
    name: 'Rohan',
    age: 26,
    city: 'Jaipur',
    price: 399,
    rating: 4.9,
    category: 'Travel & Explore',
    color: '#dcfce7',
    emoji: '🧑🏻'
  },
  {
    name: 'Meera',
    age: 22,
    city: 'Bengaluru',
    price: 499,
    rating: 5.0,
    category: 'Movies & Talks',
    color: '#fef3c7',
    emoji: '👩🏼'
  }
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = companions.filter((person) =>
    `${person.name} ${person.city} ${person.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth'
    });
    setMenuOpen(false);
  };
  return (
    <div className="tm-app">
      <header className="tm-header">
        <div className="tm-logo">
          <span className="tm-logo-icon">T</span>
          <span>TimeMate</span>
        </div>

        <nav className={menuOpen ? 'tm-nav open' : 'tm-nav'}>
          <a href="#explore" onClick={() => scrollTo('explore')}>Explore</a>
          <a href="#how" onClick={() => scrollTo('how')}>How it works</a>
          <a href="#safety" onClick={() => scrollTo('safety')}>Safety</a>
        </nav>

        <div className="tm-header-actions">
          <button className="tm-login" onClick={() => alert('Login system will be added in the next development step.')}>
            Log in
          </button>
          <button className="tm-signup" onClick={() => alert('Signup system will be added in the next development step.')}>
            Sign up
          </button>
        </div>

        <button className="tm-menu-btn" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </header>

      <section className="tm-hero">
        <div className="tm-hero-content">
          <div className="tm-pill">
            <Sparkles size={15} /> YOUR TIME, YOUR CONNECTION
          </div>

          <h1>
            Good company.
            <br />
            <span>Better moments.</span>
          </h1>

          <p>
            Meet people, share experiences and book time
            with companions for the things you love.
          </p>

          <div className="tm-hero-buttons">
            <button className="tm-primary-btn" onClick={() => scrollTo('explore')}>
              Find a Companion <ArrowRight size={18} />
            </button>
            <button className="tm-secondary-btn" onClick={() => scrollTo('how')}>
              How it works
            </button>
          </div>

          <div className="tm-trust">
            <ShieldCheck size={18} />
            <span>18+ only</span>
            <span className="tm-dot">•</span>
            <span>Respectful connections</span>
          </div>
        </div>

        <div className="tm-hero-art">
          <div className="tm-art-circle">
            <div className="tm-art-person tm-art-one">👩🏻</div>
            <div className="tm-art-person tm-art-two">👨🏽</div>
            <div className="tm-art-person tm-art-three">👩🏽</div>
            <div className="tm-art-person tm-art-four">👨🏻</div>
            <div className="tm-art-center">
              <Heart size={36} fill="#e85882" color="#e85882" />
              <span>Connect</span>
            </div>
          </div>
          <div className="tm-float-card tm-float-top">
            <Star size={16} fill="#f5b942" color="#f5b942" />
            <span>Real experiences</span>
          </div>
          <div className="tm-float-card tm-float-bottom">
            <Clock size={16} color="#7c63ea" />
            <span>Book by the hour</span>
          </div>
        </div>
      </section>

      <section className="tm-search-section" id="explore">
        <div className="tm-search-box">
          <div className="tm-search-input">
            <Search size={20} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city or activity..."
            />
          </div>
          <button className="tm-search-btn" onClick={() => scrollTo('people')}>
            Explore people
          </button>
        </div>
      </section>

      <section className="tm-section" id="people">
        <div className="tm-section-heading">
          <div>
            <div className="tm-small-label">FIND YOUR MATCH</div>
            <h2>Meet your companions</h2>
            <p>People to share your favourite moments with.</p>
          </div>
          <button className="tm-view-all" onClick={() => setSearch('')}>
            View all <ArrowRight size={16} />
          </button>
        </div>

        <div className="tm-cards">
          {filtered.map((person, index) => (
            <div className="tm-person-card" key={person.name}>
              <div
                className="tm-person-image"
                style={{ background: person.color }}
              >
                <span className="tm-person-emoji">{person.emoji}</span>
                <span className="tm-online">
                  <span className="tm-online-dot" /> Available
                </span>
                <button
                  className="tm-heart-btn"
                  onClick={() => alert('Favorites feature will be connected later.')}
                >
                  <Heart size={18} />
                </button>
              </div>

              <div className="tm-person-info">
                <div className="tm-name-line">
                  <h3>{person.name}, {person.age}</h3>
                  <span className="tm-rating">
                    <Star size={14} fill="#f5b942" color="#f5b942" />
                    {person.rating}
                  </span>
                </div>

                <div className="tm-location">
                  <MapPin size={14} /> {person.city}
                </div>

                <span className="tm-category">{person.category}</span>

                <div className="tm-card-footer">
                  <div>
                    <strong>₹{person.price}</strong>
                    <span> / hour</span>
                  </div>
                  <button
                    className="tm-book-btn"
                    onClick={() => alert('Booking system will be developed in the next steps.')}
                  >
                    Book <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="tm-empty">
            No matching companions found. Try another search.
          </div>
        )}
      </section>
      <section className="tm-activities" id="how">
        <div className="tm-small-label">MAKE TIME COUNT</div>
        <h2>Whatever your plans, find your people.</h2>

        <div className="tm-activity-grid">
          <div className="tm-activity">
            <span>☕</span>
            <h3>Coffee & Conversations</h3>
            <p>Meet, talk and enjoy good company.</p>
          </div>
          <div className="tm-activity">
            <span>🎮</span>
            <h3>Gaming</h3>
            <p>Play games and have fun together.</p>
          </div>
          <div className="tm-activity">
            <span>🌆</span>
            <h3>Explore the City</h3>
            <p>Explore public places and new experiences.</p>
          </div>
          <div className="tm-activity">
            <span>🎬</span>
            <h3>Movies & Events</h3>
            <p>Find company for movies and events.</p>
          </div>
          <div className="tm-activity">
            <span>💬</span>
            <h3>Online Chat</h3>
            <p>Connect and talk from anywhere.</p>
          </div>
          <div className="tm-activity">
            <span>📚</span>
            <h3>Learn Together</h3>
            <p>Share hobbies, skills and interests.</p>
          </div>
        </div>
      </section>

      <section className="tm-safety" id="safety">
        <div className="tm-safety-icon">
          <ShieldCheck size={34} />
        </div>
        <div>
          <h2>Connection with safety in mind.</h2>
          <p>
            TimeMate is designed for adults aged 18 and above.
            Respect, consent, privacy and safety are essential.
            Bookings are for non-sexual activities and companionship.
          </p>
        </div>
      </section>

      <section className="tm-join">
        <div>
          <div className="tm-small-label">YOUR TIME HAS VALUE</div>
          <h2>Share your interests.<br />Earn on your time.</h2>
          <p>Create a companion profile and set your own availability.</p>
        </div>
        <button
          className="tm-primary-btn"
          onClick={() => alert('Companion registration will be added later.')}
        >
          Become a Companion <ArrowRight size={18} />
        </button>
      </section>

      <footer className="tm-footer">
        <div className="tm-logo">
          <span className="tm-logo-icon">T</span>
          <span>TimeMate</span>
        </div>
        <p>Real connections. Shared experiences. Your time.</p>
        <div className="tm-footer-links">
          <span>18+ Platform</span>
          <span>Privacy</span>
          <span>Safety</span>
          <span>Terms</span>
        </div>
        <small>© 2026 TimeMate. All rights reserved.</small>
      </footer>
    </div>
  );
}

export default App;

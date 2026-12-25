import { Faq } from '../../components/Faq';
import { Footer } from '../../components/Footer';
import { Header } from '../../components/Header';
import { Hero } from '../../components/Hero';
import { Masters } from '../../components/Masters';
import { Statement } from '../../components/Statement';
import { Story } from '../../components/Story';

export default function Page() {
	return (
		<>
			<Header />
			<main id="main">
				<Hero />
				<Statement />
				<Story />
				<Masters />
				<Faq />
			</main>
			<Footer />
		</>
	);
}

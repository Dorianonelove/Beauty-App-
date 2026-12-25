export function Logo({ className = '' }: { className?: string }) {
	return (
		<a
			className={`flex items-center gap-2.5 text-[21px] font-extrabold tracking-tight ${className}`}
			href="#main"
		>
			<i className="grid size-[34px] place-items-center rounded-[10px] bg-plum text-white not-italic">
				B
			</i>
			Belora
		</a>
	);
}

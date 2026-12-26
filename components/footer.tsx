'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FaRocket, FaGalacticRepublic, FaShieldAlt, FaSatellite } from 'react-icons/fa';
import { PiLaptop, PiPlanet, PiShootingStar } from 'react-icons/pi';
import { GiAstronautHelmet, GiGalaxy } from 'react-icons/gi';
import { MdOutlineExplore, MdGamepad, MdSensors } from 'react-icons/md';

export default function Footer() {
    return (
        <footer className="w-full bg-[#030712] border-t border-zinc-900 text-zinc-400 font-sans pt-16 pb-12 px-6 lg:px-12 relative overflow-hidden">
            {/* Subtle background ambient glow */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-32 bg-cyan-500/5 blur-[120px] pointer-events-none" />

            <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 pb-12 border-b border-zinc-900">
                {/* Brand Column */}
                <div className="space-y-4 md:col-span-1">
                    <Link href="/" className="group cursor-pointer inline-block" aria-label="VerseEx home">
                        <Image
                            src="/logo.png"
                            alt="VerseEx"
                            width={1374}
                            height={1145}
                            className="h-20 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                    </Link>
                    <p className="text-xs text-zinc-500 leading-relaxed font-light">
                        Your gateway to the cosmos. Discover celestial bodies, track space research, and explore the infinite depths of our universe.
                    </p>
                    <div className="flex gap-3 text-zinc-600">
                        <GiAstronautHelmet className="text-xl hover:text-cyan-400 transition-colors cursor-pointer" />
                        <FaGalacticRepublic className="text-xl hover:text-cyan-400 transition-colors cursor-pointer" />
                        <PiPlanet className="text-xl hover:text-cyan-400 transition-colors cursor-pointer" />
                    </div>
                </div>

                {/* Navigation Links */}
                <div className="space-y-4">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-200 flex items-center gap-2">
                        <MdOutlineExplore className="text-cyan-400" />
                        Navigation
                    </h3>
                    <ul className="space-y-2.5 text-xs">
                        <li>
                            <Link href="/" className="hover:text-cyan-400 transition-colors flex items-center gap-2">
                                <FaRocket className="text-[10px] text-zinc-600" />
                                Home
                            </Link>
                        </li>
                        <li>
                            <Link href="/space-3d" className="hover:text-cyan-400 transition-colors flex items-center gap-2">
                                <PiPlanet className="text-[10px] text-zinc-600" />
                                3D-Space
                            </Link>
                        </li>
                        <li>
                            <Link href="/theatre" className="hover:text-cyan-400 transition-colors flex items-center gap-2">
                                <PiLaptop className="text-[10px] text-zinc-600" />
                                3D-Theatre
                            </Link>
                        </li>
                        <li>
                            <Link href="/games" className="hover:text-cyan-400 transition-colors flex items-center gap-2">
                                <MdGamepad className="text-[10px] text-zinc-600" />
                                Meme Games
                            </Link>
                        </li>
                    </ul>
                </div>

                {/* Future Plans */}
                <div className="space-y-4">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-200 flex items-center gap-2">
                        <PiShootingStar className="text-cyan-400" />
                        Future Plans
                    </h3>
                    <ul className="space-y-2.5 text-xs text-zinc-500">
                        <li className="flex items-center gap-2">
                            <FaSatellite className="text-[10px] text-cyan-500/70 shrink-0" />
                            <span>Live Telemetry & Satellite Tracking</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <GiGalaxy className="text-[10px] text-cyan-500/70 shrink-0" />
                            <span>Deep-Space Exoplanet Explorer</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <MdSensors className="text-[10px] text-cyan-500/70 shrink-0" />
                            <span>VR/AR Immersive Observatory</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <GiAstronautHelmet className="text-[10px] text-cyan-500/70 shrink-0" />
                            <span>Multiplayer Cosmic Missions</span>
                        </li>
                    </ul>
                </div>

                {/* Mission Status / Info */}
                <div className="space-y-4">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-200 flex items-center gap-2">
                        <FaShieldAlt className="text-cyan-400" />
                        Mission Status
                    </h3>
                    <div className="bg-zinc-950 border border-zinc-900 p-4 space-y-2 rounded-lg">
                        <p className="text-[11px] text-zinc-500 font-mono leading-relaxed">
                            To provide a 3D Space tech experience for space enthusiasts.
                        </p>
                    </div>
                </div>
            </div>

            {/* Bottom Sub-footer */}
            <div className="max-w-7xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-600 font-mono">
                <p className="flex items-center gap-2">
                    &copy; {new Date().getFullYear()} VerseEx. All rights reserved across all star systems.
                </p>
                <div className="flex space-x-6 mt-4 sm:mt-0">
                    <span className="hover:text-zinc-400 transition-colors cursor-pointer flex items-center gap-1">
                        <FaShieldAlt className="text-[10px]" />
                        Privacy Protocol
                    </span>
                    <span className="hover:text-zinc-400 transition-colors cursor-pointer flex items-center gap-1">
                        <FaRocket className="text-[10px]" />
                        Terms of Transmission
                    </span>
                </div>
            </div>
        </footer>
    );
}

        let provider, signer, walletAddress, config;
        let announcementContract, documentContract, lastTxHash = null;

        function updateDebug(msg) {
            const el = document.getElementById('debugStatus');
            if (el) el.textContent = msg;
        }
        updateDebug('MetaMask: ' + (window.ethereum ? 'OK' : 'NON DÃ‰TECTÃ‰'));

        async function loadConfig() {
            const res = await fetch('/api/config');
            const json = await res.json();
            config = json.data || json;
        }

        async function toggleWallet() {
            console.log('[Wallet] Button clicked');
            console.log('[Wallet] MetaMask detected:', !!window.ethereum);
            if (walletAddress) {
                walletAddress = null; signer = null;
                document.getElementById('walletInfo').textContent = 'Non connectÃ©';
                document.getElementById('walletDot').classList.remove('connected');
                const btn = document.getElementById('connectBtn');
                btn.textContent = 'Connecter MetaMask';
                btn.classList.remove('disconnect');
                document.getElementById('connectNotice').style.display = 'block';
                showToast('Wallet dÃ©connectÃ©');
            } else {
                if (!window.ethereum) {
                    alert('MetaMask non dÃ©tectÃ© ! Installez MetaMask et rechargez la page.');
                    showToast('MetaMask non dÃ©tectÃ© !', true);
                    return;
                }
                await connectWallet();
            }
        }

        async function ensureCorrectNetwork() {
            const net = config.network;
            const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
            if (currentChainId === net.chainId) return;
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: net.chainId }]
                });
            } catch (switchError) {
                if (switchError.code === 4902) {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: net.chainId,
                            chainName: net.chainName,
                            rpcUrls: [net.rpcUrl],
                            nativeCurrency: net.nativeCurrency
                        }]
                    });
                } else {
                    throw switchError;
                }
            }
        }

        async function connectWallet() {
            if (typeof window.ethereum === 'undefined') {
                showToast('MetaMask non dÃ©tectÃ© !', true); return;
            }
            try {
                await loadConfig();
                await ensureCorrectNetwork();
                provider = new ethers.BrowserProvider(window.ethereum);
                await provider.send('eth_requestAccounts', []);
                signer = await provider.getSigner();
                walletAddress = await signer.getAddress();

                announcementContract = new ethers.Contract(
                    config.contracts.announcementLog.address,
                    config.contracts.announcementLog.abi,
                    signer
                );
                documentContract = new ethers.Contract(
                    config.contracts.documentRegistry.address,
                    config.contracts.documentRegistry.abi,
                    signer
                );

                document.getElementById('walletInfo').textContent =
                    walletAddress.slice(0,6) + '...' + walletAddress.slice(-4);
                document.getElementById('walletDot').classList.add('connected');

                const roleRes = await fetch(`/api/roles/${walletAddress}`);
                const roleData = await roleRes.json();
                if (roleData.role !== 'Professor') {
                    showToast('AccÃ¨s refusÃ© â€” ce dashboard est rÃ©servÃ© aux professeurs', true);
                    toggleWallet();
                    return;
                }

                document.getElementById('walletInfo').textContent += ' Professeur';
                document.getElementById('connectNotice').style.display = 'none';
                const btn = document.getElementById('connectBtn');
                btn.textContent = 'DÃ©connecter';
                btn.classList.add('disconnect');
                showToast('MetaMask connectÃ© !');
                loadStats();
                loadAnnouncements();
                loadTracker();

                window.ethereum.on('accountsChanged', () => location.reload());
            } catch (e) {
                console.error('Wallet error:', e);
                const msg = e.code === 4001 ? 'Connexion annulÃ©e'
                    : e.code === -32002 ? 'MetaMask dÃ©jÃ  sollicitÃ©, vÃ©rifiez la popup'
                    : e.message?.includes('fetch') ? 'Serveur inaccessible, relancez node server.js'
                    : 'Erreur: ' + (e.reason || e.message || 'inconnue');
                showToast(msg, true);
            }
        }

        async function loadStats() {
            try {
                const [annRes, docRes, ackRes] = await Promise.all([
                    fetch('/api/announcements'),
                    fetch('/api/documents'),
                    fetch('/api/analytics')
                ]);
                const annJson = await annRes.json();
                const docJson = await docRes.json();
                const ackJson = await ackRes.json();

                const annList = annJson.data || [];
                const docList = docJson.data || [];
                const totalAcks = ackJson.data?.totalAcknowledgments || 0;

                document.getElementById('statAnnouncements').textContent = annList.length;
                document.getElementById('statDocuments').textContent = docList.length;
                document.getElementById('statAcks').textContent = totalAcks;
            } catch (e) {
                console.error('Stats error', e);
            }
        }

        async function publishAnnouncement() {
            if (!signer) { showToast('Connectez MetaMask dabord !', true); return; }
            const title = document.getElementById('title').value.trim();
            const content = document.getElementById('content').value.trim();
            const category = document.getElementById('category').value;
            const targetGroup = document.getElementById('targetGroup').value.trim() || 'all';
            if (!title || !content) { showToast('Remplissez le titre et le contenu !', true); return; }

            const btn = document.getElementById('publishBtn');
            btn.disabled = true;
            btn.textContent = 'En attente de MetaMask...';

            try {
                // Compute content hash
                const encoder = new TextEncoder();
                const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(title + content));
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                const contentHash = '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

                const iface = new ethers.Interface(config.contracts.announcementLog.abi);
                const data = iface.encodeFunctionData('publishAnnouncement(string,string,bytes32)',
                    [category, targetGroup, contentHash]);

                const tx = await signer.sendTransaction({
                    to: config.contracts.announcementLog.address,
                    data: data,
                    value: ethers.parseEther("0.001"),
                    gasLimit: 300000
                });

                lastTxHash = tx.hash;
                btn.textContent = 'Transaction en cours...';
                showToast('Transaction envoyÃ©e ! En attente de confirmation...');
                const receipt = await tx.wait();

                if (receipt && receipt.status === 1) {
                    showToast('Annonce publiÃ©e sur la blockchain !');
                    document.getElementById('title').value = '';
                    document.getElementById('content').value = '';
                    loadStats();
                    loadAnnouncements();
                    loadTracker();
                }
            } catch (e) {
                console.error(e);
                if (e.code === 4001 || e.message?.includes('denied')) {
                    showToast('Transaction annulÃ©e', true);
                } else {
                    showToast('Erreur: ' + (e.reason || e.message), true);
                }
            }

            btn.disabled = false;
            btn.textContent = 'Publier â€” MetaMask va s\'ouvrir';
        }

        async function registerDocument() {
            if (!signer) { showToast('Connectez MetaMask dabord !', true); return; }
            const fileName = document.getElementById('docName').value.trim();
            const fileInput = document.getElementById('docFile');
            if (!fileName) { showToast('Entrez un nom de document !', true); return; }
            if (!fileInput.files[0]) { showToast('SÃ©lectionnez un fichier !', true); return; }

            const btn = document.getElementById('docBtn');
            btn.disabled = true;
            btn.textContent = 'Calcul du hash...';

            try {
                const buffer = await fileInput.files[0].arrayBuffer();
                const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                const fileHash = '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

                document.getElementById('hashPreview').style.display = 'block';
                document.getElementById('hashPreview').textContent = 'Hash: ' + fileHash;

                btn.textContent = 'En attente de MetaMask...';

                const tx = await documentContract.registerDocument(fileName, fileHash, 'all', { value: ethers.parseEther("0.001") });
                lastTxHash = tx.hash;
                btn.textContent = 'Transaction en cours...';
                await tx.wait();
                showToast('Hash enregistrÃ© sur la blockchain !');
                document.getElementById('docName').value = '';
                fileInput.value = '';
                document.getElementById('hashPreview').style.display = 'none';
                loadStats();
            } catch (e) {
                if (e.code === 4001) showToast('Transaction annulÃ©e', true);
                else showToast('Erreur: ' + (e.reason || e.message), true);
            }

            btn.disabled = false;
            btn.textContent = 'Enregistrer â€” MetaMask va s\'ouvrir';
        }

        async function loadAnnouncements() {
            const container = document.getElementById('announcementsList');
            try {
                const res = await fetch('/api/announcements');
                const json = await res.json();
                const list = json.data || [];
                if (list.length === 0) {
                    container.innerHTML = '<p style="color:#64748b;font-size:0.9rem;">Aucune annonce publiÃ©e.</p>';
                    return;
                }
                container.innerHTML = '';
                for (let i = list.length - 1; i >= 0; i--) {
                    const a = list[i];
                    const time = new Date(a.timestamp).toLocaleString();
                    container.innerHTML += `
                        <div class="announcement-card">
                            <h3>${a.category} <span style="color:#64748b;font-size:0.75rem;">[${a.targetGroup}]</span></h3>
                            <div class="meta">
                                #${a.id} Â· ${time} Â·
                                <span style="color:#6366f1;">${a.professor.slice(0,6)}...${a.professor.slice(-4)}</span>
                                ${lastTxHash ? `Â· <a href="#" class="tx-link" onclick="showTx('${lastTxHash}')">DerniÃ¨re TX</a>` : ''}
                            </div>
                        </div>`;
                }
            } catch (e) {
                container.innerHTML = '<p style="color:#ef4444;">Erreur de chargement</p>';
            }
        }

        const KNOWN_STUDENTS = [
            { address: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8', name: 'Ã‰tudiant #1' },
            { address: '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc', name: 'Ã‰tudiant #2' },
            { address: '0x90f79bf6eb2c4f870365e785982e1f101e93b906', name: 'Ã‰tudiant #3' },
        ];

        async function loadTracker() {
            const container = document.getElementById('trackerList');
            try {
                const res = await fetch('/api/announcements');
                const json = await res.json();
                const list = json.data || [];
                if (list.length === 0) {
                    container.innerHTML = '<p style="color:#64748b;font-size:0.9rem;">Aucune annonce.</p>';
                    return;
                }
                container.innerHTML = '';
                for (let i = list.length - 1; i >= 0; i--) {
                    const a = list[i];
                    let rows = '', readCount = 0;
                    for (const student of KNOWN_STUDENTS) {
                        const ackRes = await fetch(`/api/acknowledge/${student.address}/${a.id}`);
                        const ackJson = await ackRes.json();
                        if (ackJson.hasRead) readCount++;
                        rows += `<div style="display:flex;justify-content:space-between;padding:6px 10px;border-bottom:1px solid #1e293b;">
                            <span style="font-size:0.8rem;color:#94a3b8;">${student.name}</span>
                            <span style="font-size:0.8rem;${ackJson.hasRead ? 'color:#22c55e' : 'color:#64748b'}">${ackJson.hasRead ? 'Lu' : 'Non lu'}</span>
                        </div>`;
                    }
                    container.innerHTML += `
                        <div class="announcement-card" style="margin-bottom:12px;">
                            <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                                <h3>#${a.id} â€“ ${a.category}</h3>
                                <span style="background:#6366f1;color:white;padding:3px 10px;border-radius:20px;font-size:0.75rem;">${readCount}/${KNOWN_STUDENTS.length} lus</span>
                            </div>
                            <div style="background:#0f172a;border-radius:8px;overflow:hidden;">${rows}</div>
                        </div>`;
                }
            } catch (e) {
                container.innerHTML = '<p style="color:#ef4444;">Erreur</p>';
            }
        }

        function showTx(hash) {
            showToast('TX: ' + hash.slice(0, 10) + '...' + hash.slice(-6));
        }

        function showToast(msg, isError = false) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.className = 'toast' + (isError ? ' error' : '');
            t.style.display = 'block';
            setTimeout(() => t.style.display = 'none', 4000);
        }

        if (window.ethereum) {
            window.ethereum.request({ method: 'eth_accounts' }).then(accounts => {
                if (accounts.length > 0) {
                    document.getElementById('walletInfo').textContent = 'Connectez-vous';
                    document.getElementById('walletDot').classList.add('connected');
                }
            });
        }

        loadStats();
        loadAnnouncements();
        loadTracker();
    

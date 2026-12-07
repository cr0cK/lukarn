import type { Messages } from './messages-en';

/**
 * French interface catalogue.
 *
 * Typed as `Messages`, the shape of `messages-en.ts`: a missing key, a spurious
 * one or a different parameter list is a compilation error rather than an
 * English word appearing in a French sentence.
 *
 * **Impersonal register throughout**: "Se déconnecter", "Aucune photo", never
 * "vous". A gallery is installed by strangers for strangers, and the choice
 * between tu and vous would have to be made five hundred times, wrongly at least
 * once.
 *
 * That holds because everything here is read on a screen, where nobody has been
 * addressed. It does not travel: the emails in
 * `packages/server/src/i18n/messages-fr.ts` are letters to one person and say
 * "vous", and applying this paragraph to them is what once put "Ne le transmettre
 * à personne" into an invitation.
 */
export const fr: Messages = {
  /* ------------------------------------------------------------- Everywhere */

  'common.cancel': 'Annuler',
  'common.save': 'Enregistrer',
  'common.saving': 'Enregistrement…',
  'common.sending': 'Envoi…',
  'common.close': 'Fermer',
  'common.loading': 'Chargement…',
  'common.loadingLabel': 'Chargement',
  'common.saveFailed': 'L’enregistrement a échoué.',
  'common.tryAgain': 'Réessayer',
  'common.hide': 'masquer',
  'common.menu': 'Menu',
  'common.emailPlaceholder': 'nom@exemple.com',
  'toast.providerLabel': 'Notification',
  'toast.viewportLabel': 'Notifications (touche {hotkey})',

  /* ------------------------------------------------------- Dates and units */

  'unit.byte': 'o',
  'compass.north': 'N',
  'compass.south': 'S',
  'compass.east': 'E',
  'compass.west': 'O',

  'relative.justNow': 'à l’instant',
  'relative.minutes': (minutes: number) => `il y a ${minutes} min`,
  'relative.hours': (hours: number) => `il y a ${hours} h`,
  'relative.yesterday': 'hier',
  'relative.days': (days: number) => `il y a ${days} jours`,

  'day.today': 'Aujourd’hui',
  'day.yesterday': 'Hier',

  /* ------------------------------------------------------------- Top bar */

  'topbar.back': 'Retour aux albums',
  'topbar.home': 'La liste des albums',
  'topbar.admin': 'Administration',
  'topbar.signOut': 'Se déconnecter',
  'topbar.install': 'Installer',
  'topbar.view': 'Affichage',
  'topbar.account': 'Compte',
  'topbar.activity': 'Activité récente',
  'topbar.activityUnread': (unread: number) =>
    `Activité récente : ${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}`,
  'topbar.actionTooltip': (state: string, action: string) => `${state} — ${action}`,
  'topbar.actionLabel': (state: string, action: string) => `${state}. ${action}.`,

  /* ---------------------------------------------------- Onglets bas (téléphone) */

  'tabs.label': 'Sections principales',
  'tabs.albums': 'Albums',
  'tabs.search': 'Recherche',
  'tabs.activity': 'Activité',
  'tabs.account': 'Compte',

  /* ------------------------------------------------- Réglages du lecteur */

  'prefs.title': 'Réglages',
  'prefs.section': 'Préférences',
  'prefs.scope': 'Retenu par ce navigateur, pas par le compte.',
  'prefs.language': 'Langue',
  'prefs.theme': 'Thème',
  'prefs.themeDark': 'Sombre',
  'prefs.themeLight': 'Clair',
  'prefs.themeHint': "Suit votre appareil tant que vous n'avez pas choisi ici.",
  'prefs.profileSection': 'Profil & Notifications',
  'prefs.profileScope':
    'Nom affiché sous les commentaires et préférences de notification pour vos albums.',
  'prefs.email': 'Adresse email',
  'prefs.emailHint':
    'Les commentaires et les notifications d’albums sont associés à cette adresse vérifiée.',
  'prefs.displayName': 'Nom affiché',
  'prefs.displayNameHint': 'Signature affichée sous vos commentaires.',
  'prefs.notify': 'Notifications par email',
  'prefs.notifyHint':
    'Recevoir des alertes par email lors de l’ajout de photos et de réponses à vos commentaires.',
  'prefs.profileSaved': 'Profil mis à jour',

  /* ------------------------------------------------------------ Sheets */

  'sheet.expand': 'Déplier',
  'sheet.collapse': 'Replier',

  /* --------------------------------------------------------------- Search */

  'search.label': 'Rechercher',
  'search.placeholder': 'Rechercher…',
  'search.results': 'Résultats de recherche',
  'search.albums': 'Albums',
  'search.days': 'Jours et lieux',
  'search.photos': 'Photos',
  'search.searching': 'Recherche…',
  'search.empty': 'Aucun résultat',

  /* ------------------------------------------------------------- Shortcuts */

  'shortcuts.title': 'Raccourcis clavier',
  'shortcuts.albums': 'Albums',
  'shortcuts.grid': 'Grille',
  'shortcuts.viewer': 'Visionneuse',
  'shortcuts.search': 'Rechercher un album, un lieu, une photo',
  'shortcuts.walk': 'Parcourir les suggestions',
  'shortcuts.openSuggestion': 'Ouvrir la suggestion',
  'shortcuts.escapeSearch': 'Fermer la liste, puis vider le champ',
  'shortcuts.move': 'Se déplacer entre les photos',
  'shortcuts.openFullscreen': 'Ouvrir en plein écran',
  'shortcuts.firstLast': 'Première / dernière photo',
  'shortcuts.backToAlbums': 'Retour aux albums',
  'shortcuts.prevNext': 'Photo précédente / suivante',
  'shortcuts.escapeViewer': 'Quitter le zoom, puis fermer',
  'shortcuts.fullscreen': 'Plein écran',
  'shortcuts.info': 'Informations et EXIF',
  'shortcuts.comments': 'Commentaires',
  'shortcuts.download': 'Télécharger l’original',
  'shortcuts.zoom': 'Zoom à 100 %',
  'shortcuts.caption': 'Masquer / afficher la légende',
  'shortcuts.chrome': 'Masquer l’habillage, ne garder que la photo',
  'shortcuts.wheelTrigger': 'Molette',
  'shortcuts.dragTrigger': 'Glisser',
  'shortcuts.wheel': 'Zoomer ou dézoomer',
  'shortcuts.drag': 'Se déplacer dans l’image, ou dans le repère en bas à droite',
  'shortcuts.play': 'Lecture / pause de la vidéo',

  /* ---------------------------------------------------------- Installation */

  'install.title': 'Ajouter à l’écran d’accueil',
  'install.share': 'Partager',
  'install.shareHint': 'Le carré avec une flèche, en bas de l’écran sur iPhone.',
  'install.addToHome': 'Sur l’écran d’accueil',
  'install.addToHomeHint': 'Un peu plus bas dans la liste.',
  'install.add': 'Ajouter',
  'install.addHint': 'En haut à droite. Une nouvelle connexion sera demandée, une seule fois.',

  /* -------------------------------------------------------------- Sign-in */

  'login.subtitle': 'Se connecter pour accéder aux albums.',
  'login.username': 'Identifiant',
  'login.password': 'Mot de passe',
  'login.submit': 'Se connecter',
  'login.submitting': 'Connexion…',
  'login.failed': 'Connexion impossible. Réessayer.',
  'login.noAccount': 'Aucun compte n’est encore configuré.',
  'login.createAdmin': 'Créer le premier administrateur sur le serveur :',
  'login.createAdminFromSource': 'Ou, depuis les sources :',
  'login.withPhone': 'Se connecter avec un téléphone',

  'login.email': 'Adresse email',
  'login.emailHint': 'Invité par email ? Se connecter avec un code envoyé à cette adresse.',
  'login.sendCode': 'Recevoir un code',
  'login.sendFailed': 'Le code n’a pas pu être envoyé.',
  'login.mailNotConfigured':
    'Cette galerie n’a pas de serveur mail : elle ne peut pas envoyer de code. Se connecter avec un identifiant et un mot de passe.',
  'login.codeSent': (length: number, email: string) =>
    `Si ${email} est connue ici, un code à ${length} chiffres est en route.`,
  'login.codeFromEmail': (length: number, email: string) =>
    `Saisir le code à ${length} chiffres reçu à ${email}.`,
  'login.codeLabel': 'Code de connexion',
  'login.codeFailed': 'Le code n’a pas pu être vérifié.',
  'login.nameLabel': 'Nom affiché',
  'login.namePlaceholder': 'Le nom tel qu’il apparaîtra',
  'login.nameNeeded':
    'Ce code est une invitation. Indiquer le nom sous lequel être connu ici, puis renvoyer le code.',
  'login.resend': 'Envoyer un autre code',
  'login.otherAddress': 'Utiliser une autre adresse',
  'login.invitationExpired':
    'Une invitation expirée ne peut pas être renouvelée ici : en demander une nouvelle à la personne qui l’a envoyée.',

  'password.show': 'Afficher le mot de passe',
  'password.hide': 'Masquer le mot de passe',

  /* ------------------------------------------------------- Screen pairing */

  'device.title': 'Se connecter avec un téléphone',
  'device.hint':
    'Scanner ce code avec un téléphone déjà connecté, puis autoriser cet écran depuis le téléphone.',
  'device.qr': (url: string) => `QR code vers ${url}`,
  'device.orGoTo': 'Ou ouvrir',
  'device.andEnter': 'et saisir',
  'device.expired': 'Ce code a expiré.',
  'device.newCode': 'Afficher un nouveau code',
  'device.waiting': 'En attente de l’autorisation…',
  'device.usePassword': 'Utiliser un identifiant et un mot de passe',

  'pair.expiredTitle': 'Ce code n’est plus valable',
  'pair.expiredBody':
    'Une demande expire au bout de cinq minutes. Relancer la connexion depuis l’écran, puis scanner le nouveau code.',
  'pair.enterAnother': 'Saisir un autre code',
  'pair.doneTitle': 'C’est fait',
  'pair.doneBody': 'L’écran s’ouvre dans quelques secondes, avec les albums de',
  'pair.doneAccount': 'ce compte',
  'pair.backToAlbums': 'Retour aux albums',
  'pair.alreadyTitle': 'Cet écran a déjà été appairé',
  'pair.alreadyBody':
    'Un compte a déjà autorisé cette demande. Si ce n’était pas le bon, relancer la connexion depuis l’écran pour obtenir un nouveau code.',
  'pair.approveTitle': 'Autoriser cet écran ?',
  'pair.approveCheck': 'Vérifier que ce code est bien celui affiché sur l’écran à appairer.',
  'pair.approveWarning':
    'L’écran accédera aux mêmes albums que ce compte, tant que son mot de passe reste inchangé. Il ne pourra pas signer de commentaires en son nom.',
  'pair.approve': 'Autoriser',
  'pair.approving': 'Autorisation…',
  'pair.formTitle': 'Appairer un écran',
  'pair.formHint': 'Saisir le code affiché sur l’écran à appairer.',
  'pair.continue': 'Continuer',

  /* ---------------------------------------------------------- Album list */

  'albums.loading': 'Chargement des albums',
  'albums.loadFailed': 'Impossible de charger les albums.',
  'albums.none': 'Aucun album n’est attribué à ce compte.',
  'albums.noneAdmin': 'Créer un album depuis /admin, puis l’attribuer à un compte.',
  'albums.noneVisitor': 'Demander à l’administrateur de cette instance d’en attribuer un.',
  'albums.neverSynced': 'Pas encore synchronisé',
  'albums.empty': 'Album vide',
  'albums.itemCount': (count: number) =>
    `${count.toLocaleString('fr-FR')} élément${count > 1 ? 's' : ''}`,

  /* --------------------------------------------------------------- Album */

  'album.title': 'Album',
  'album.loadingPhotos': 'Chargement des photos',
  'album.loadFailed': 'Impossible de charger cet album.',
  'album.empty': 'Cet album ne contient encore aucune photo.',
  'album.emptyNeverSynced': 'Lancer une synchronisation depuis la page d’administration.',
  'album.emptyCheckFolder': 'Vérifier le dossier Drive vers lequel il pointe.',
  'album.newestFirst': 'Plus récentes d’abord',
  'album.oldestFirst': 'Plus anciennes d’abord',
  'album.showNewestFirst': 'Afficher les plus récentes d’abord',
  'album.showOldestFirst': 'Afficher les plus anciennes d’abord',
  'album.byMonth': 'Par mois',
  'album.byDay': 'Par jour',
  'album.groupByDay': 'Grouper par jour',
  'album.groupByMonth': 'Grouper par mois',
  'album.describe': '+ Décrire cet album',
  'album.editDescription': 'Modifier la description de l’album',
  'album.descriptionPlaceholder': 'Ce que contient cet album',
  'album.descriptionLabel': 'Description de l’album',
  'album.select': 'Sélectionner',
  'album.cancelSelection': 'Annuler',
  'album.selectionActions': 'Sélection de photos',

  /* ------------------------------------------------------ Grid and sections */

  'section.expand': 'Déplier',
  'section.collapse': 'Replier',
  'section.unit': (count: number) => (count > 1 ? 'éléments' : 'élément'),
  'section.label': (label: string, count: number) =>
    `${label}, ${count} élément${count > 1 ? 's' : ''}`,
  'section.editNote': 'Modifier la note',
  'section.annotate': 'Annoter ce jour',
  'section.annotateDay': (label: string) => `Annoter ${label}`,
  'section.place': 'Lieu',
  'section.placePlaceholder': 'Lieu (facultatif)',
  'section.notePlaceholder': 'Ce qui s’est passé ce jour-là',
  'section.noteLabel': 'Note du jour',

  'thumb.unavailable': 'Aperçu indisponible',

  /* -------------------------------------------------------------- Viewer */

  'viewer.close': 'Fermer (Échap)',
  'viewer.progress': 'Progression dans l’album',
  'viewer.actions': 'Actions sur la photo',
  'viewer.information': 'Informations',
  'viewer.zoomIn': 'Zoomer',
  'viewer.zoomOut': 'Revenir à la taille de l’écran',
  'viewer.download': 'Télécharger l’original',
  'viewer.fullscreen': 'Plein écran',
  'viewer.hideChrome': 'Masquer l’habillage',
  'viewer.showChrome': 'Afficher l’habillage (h)',
  'viewer.cover': 'Couverture de l’album',
  'viewer.setCover': 'Définir comme couverture',
  'viewer.coverFailed': 'La couverture n’a pas pu être enregistrée.',
  'viewer.previous': 'Précédente (←)',
  'viewer.next': 'Suivante (→)',
  'viewer.shortcut': (label: string, shortcut: string) => `${label} (${shortcut})`,
  'viewer.comments': 'Commentaires (c)',
  'viewer.commentsCount': (total: number) => `Commentaires : ${total} (c)`,
  'viewer.commentsUnread': (total: number, unread: number) =>
    `Commentaires : ${total}, dont ${unread} non lu${unread > 1 ? 's' : ''} (c)`,
  'viewer.videoFailed': 'Cette vidéo n’a pas pu être lue.',
  'viewer.videoTranscoding':
    'Ce navigateur ne décode pas son format. Une version lisible est en cours de préparation sur le serveur : elle démarrera ici dès qu’elle sera prête. Le fichier original reste téléchargeable.',
  'viewer.videoUnsupported':
    'Son format n’est peut-être pas lisible par ce navigateur. Le fichier original reste téléchargeable.',
  'viewer.downloadShort': 'Télécharger',

  'zoom.loadingPhoto': 'Chargement de la photo',
  'zoom.limited': (available: number, natural: number) =>
    `rendu à ${available} px sur ${natural} px`,
  'zoom.loadingHd': 'chargement HD…',
  'zoom.failed': 'Cette image n’a pas pu être affichée.',
  'zoom.locator': 'Repère de position : cliquer ou faire glisser pour se déplacer dans la photo',

  /* -------------------------------------------------------------- Caption */

  'caption.thatDay': 'Ce jour-là',
  'caption.show': 'Afficher la légende (l)',
  'caption.hide': 'Masquer la légende (l)',
  'caption.expand': 'Déplier la légende',
  'caption.collapse': 'Replier la légende',
  'caption.describe': '+ Décrire cette photo',
  'caption.edit': 'Modifier la description de cette photo',
  'caption.placeholder': 'Ce qui se passe sur cette photo',
  'caption.label': 'Description de la photo',

  /* ---------------------------------------------------------- Side panel */

  'panel.label': 'Informations et commentaires',
  'panel.close': 'Fermer le panneau (Échap)',
  'panel.sections': 'Onglets du panneau',
  'panel.info': 'Infos',
  'panel.comments': 'Commentaires',

  /* ------------------------------------------------------------ EXIF rows */

  'exif.place': 'Lieu',
  'exif.thatDay': 'Ce jour-là',
  'exif.taken': 'Prise le',
  'exif.modified': 'Modifiée le',
  'exif.dimensions': 'Dimensions',
  'exif.size': 'Poids',
  'exif.duration': 'Durée',
  'exif.camera': 'Appareil',
  'exif.lens': 'Objectif',
  'exif.focalLength': 'Focale',
  'exif.aperture': 'Ouverture',
  'exif.shutter': 'Vitesse',
  'exif.iso': 'ISO',
  'exif.position': 'Position',
  'exif.noPosition': 'Aucune donnée GPS',

  /* ------------------------------------------------------------- Comments */

  'comments.loading': 'Chargement des commentaires',
  'comments.loadFailed': 'Les commentaires n’ont pas pu être chargés.',
  'comments.empty': 'Aucun commentaire. À écrire le premier.',
  'comments.placeholder': (name: string) => `Commenter en tant que ${name}…`,
  'comments.signedAs': 'Signé',
  'comments.changeAddress': 'Changer d’adresse',
  'comments.disabled':
    'Commentaires indisponibles : cette galerie n’a pas de serveur mail configuré.',
  'comments.signIn': 'S’identifier pour commenter',
  'comments.reply': 'Répondre',
  'comments.replyPlaceholder': (name: string) => `Répondre à ${name}…`,
  'comments.edit': (seconds: number) => `Corriger (${seconds} s)`,
  'comments.editHint': 'Corriger une faute, dans les trente secondes après publication',
  'comments.editFailed': 'La correction n’a pas pu être enregistrée.',
  'comments.delete': 'Supprimer',
  'comments.post': 'Publier',
  'comments.postFailed': 'Le commentaire n’a pas pu être publié.',
  'comments.emoji': 'Ajouter un emoji',
  'comments.emojiHint': 'Ajouter un emoji — « :) » devient 🙂',
  'comments.emojiGroup': 'Emoji',
  'comments.inReply': 'en réponse',

  /* ------------------------------------------------------- Activity drawer */

  'feed.title': 'Activité récente',
  'feed.subtitle': 'Les derniers messages, toutes photos confondues.',
  'feed.close': 'Fermer l’activité (Échap)',
  'feed.everyAlbum': 'Tous les albums',
  'feed.thisAlbum': 'Cet album',
  'feed.loading': 'Chargement de l’activité',
  'feed.loadFailed': 'L’activité n’a pas pu être chargée.',
  'feed.empty': 'Aucun commentaire pour l’instant. Ouvrir une photo pour écrire le premier.',
  'feed.older': 'Messages plus anciens',
  'feed.view': (photo: string, album: string) => `Voir ${photo} dans ${album}`,
  'feed.removedPhoto': 'photo retirée de l’index',

  /* ------------------------------------------------------------- Identity */

  'identity.intro':
    'Pour commenter, il faut dire qui écrit. L’adresse signe les messages, prévient des réponses et annonce les nouvelles photos des albums ouverts ; elle n’est montrée à personne d’autre. Chaque email porte un lien pour tout arrêter.',
  'identity.namePlaceholder': 'Le nom tel qu’il apparaîtra',
  'identity.nameLabel': 'Nom affiché',
  'identity.emailLabel': 'Adresse email',
  'identity.sendFailed': 'Le code n’a pas pu être envoyé.',
  'identity.getCode': 'Recevoir un code',
  'identity.codeSent': (length: number) =>
    `Un code à ${length} chiffres vient d’être envoyé à l’adresse`,
  'identity.codeLabel': 'Code de vérification',
  'identity.checkFailed': 'Le code n’a pas pu être vérifié.',
  'identity.fixAddress': 'Corriger l’adresse',
  'identity.checking': 'Vérification…',
  'identity.confirm': 'Confirmer',

  /* --------------------------------------------------------- Administration */

  'admin.title': 'Administration',
  'admin.sections': 'Rubriques d’administration',
  'admin.notSet': 'Non renseigné',
  'admin.groupLibrary': 'Bibliothèque',
  'admin.groupPeople': 'Personnes',
  'admin.groupInstance': 'Cette instance',
  'admin.tabStorage': 'Stockages',
  'admin.tabAlbums': 'Albums',
  'admin.tabAccounts': 'Utilisateurs',
  'admin.tabComments': 'Commentaires',
  'admin.tabIdentity': 'Identité',
  'admin.tabServer': 'Serveur',
  'admin.tabVisits': 'Visites',
  /* Liens de partage — la page qu’ouvre un lien, et la section qui les liste.
   *
   * La page est lue par une personne à qui l’on a écrit : elle s’adresse à elle.
   * La section d’administration est un écran, au registre impersonnel du reste
   * d’`/admin`. */
  'share.revoked': 'Ce lien de partage a été suspendu.',
  'share.expired': 'Ce lien a expiré.',
  'share.gone': 'La photo de ce lien ne se trouve plus dans la galerie.',
  'share.unknown': 'Ce lien de partage est introuvable. Vérifiez l’adresse qui vous a été envoyée.',
  'share.elsewhere': 'Ouvrez le lien que l’on vous a envoyé pour voir les photos.',

  'admin.tabShares': 'Partages',
  'shares.title': 'Partages',
  'shares.intro':
    'Un lien ouvre un album, ou une photo, à quelqu’un qui n’a pas de compte ici. Quiconque le détient peut l’ouvrir : l’envoyer comme on enverrait les photos elles-mêmes.',
  'shares.none': 'Aucun lien émis pour l’instant.',
  'shares.newTitle': 'Nouveau lien',
  'shares.album': 'Album',
  'shares.mediaId': 'Une seule photo (identifiant)',
  'shares.mediaHint': 'Laisser vide pour partager tout l’album.',
  'shares.label': 'Intitulé',
  'shares.labelHint': 'À qui il a été envoyé. Rien de ce que lit le destinataire ne le porte.',
  'shares.expiresAt': 'Expire le',
  'shares.expiresHint': 'Laisser vide pour un lien sans date de fin.',
  'shares.create': 'Émettre le lien',
  'shares.copy': 'Copier l’adresse',
  'shares.copied': 'Copié',
  'shares.revoke': 'Suspendre',
  'shares.delete': 'Supprimer',
  'shares.confirmRevoke':
    'Retirer ferme le lien pour qui le détient, et conserve la trace de ses ouvertures.',
  'shares.confirmDelete':
    'Supprimer définitivement ce partage ? Son lien cessera immédiatement de fonctionner.',
  'shares.stateLive': 'En service',
  'shares.stateRevoked': 'Suspendu',
  'shares.stateExpired': 'Expiré',
  'shares.kindAlbum': 'Album entier',
  'shares.kindMedia': 'Une photo',
  'shares.neverOpened': 'Jamais ouvert',
  'shares.lastOpened': (when: string) => `Dernière ouverture ${when}`,
  'shares.openings': (count: number) =>
    count === 1 ? '1 ouverture enregistrée' : `${count} ouvertures enregistrées`,
  'shares.issuedBy': (who: string, when: string) => `Émis par ${who} le ${when}`,
  'shares.expiresOn': (when: string) => `Expire le ${when}`,
  'shares.createFailed': 'Impossible d’émettre ce lien.',
  'shares.edit': 'Modifier',
  'shares.editTitle': 'Modifier le lien de partage',
  'shares.save': 'Enregistrer',
  'shares.updateFailed': 'Impossible de mettre à jour ce lien.',
  'shares.share': 'Partager',
  'shares.shareAlbum': 'Partager l’album',
  'shares.sharePhoto': 'Partager la photo',
  'shares.shareDialogIntro': 'Générer un lien direct pour quelqu’un sans compte.',
  'shares.expiry7Days': '7 jours',
  'shares.expiry30Days': '30 jours',
  'shares.expiryNever': 'Sans expiration',
  'shares.shareCreated': 'Lien créé et copié dans le presse-papiers.',
  'shares.new': '+ Nouveau partage',
  'shares.searchPlaceholder': 'Rechercher des liens…',
  'shares.noSearchResults': 'Aucun lien ne correspond à votre recherche.',
  'shares.createSuccess': 'Lien de partage émis.',
  'shares.restore': 'Réactiver',
  'shares.restoreTitle': 'Réactiver le lien de partage',
  'shares.confirmRestore':
    'Réactiver ce lien permettra de l’ouvrir à nouveau avec son adresse d’origine.',
  'shares.restoreExpiredWarning':
    'Ce lien a dépassé sa date d’expiration précédente. Choisissez une nouvelle date d’expiration ou réactivez-le de façon permanente.',
  'shares.restoreFailed': 'Impossible de réactiver ce lien.',
  'shares.restoreSuccess': 'Lien de partage réactivé.',
  'shares.extend': 'Prolonger',
  'shares.expiryCustom': 'Date personnalisée',
  'shares.previousMonth': 'Mois précédent',
  'shares.nextMonth': 'Mois suivant',
  'shares.time': 'Heure',
  'shares.date': 'Date',
  'shares.modeWholeAlbum': 'Album entier',
  'shares.modePhotoSelection': 'Sélection de photos',
  'shares.filterAlbum': 'Filtrer l’album',
  'shares.selectPhotosHint': 'Cliquer sur les photos pour les ajouter ou les retirer du lien.',
  'shares.selectedCount': (count: number) =>
    `${count} photo${count === 1 ? '' : 's'} sélectionnée${count === 1 ? '' : 's'}`,
  'shares.selectionItemCount': (count: number) => `${count} photo${count === 1 ? '' : 's'}`,
  'shares.noPhotosInAlbum': 'Aucune photo dans cet album.',
  'shares.loadMorePhotos': 'Charger plus de photos',
  'shares.clearSelection': 'Tout désélectionner',
  'shares.kindSelection': 'Sélection',
  'shares.shareSelection': 'Partager la sélection',
  'shares.selectionDefaultTitle': 'Photographies partagées',

  'admin.statusFailed': 'Impossible de charger l’état du serveur.',

  'admin.oauthConnected': 'Google Drive est connecté. La première synchronisation a démarré.',
  'admin.oauthDenied': 'Autorisation refusée du côté de Google.',
  'admin.oauthInvalid': 'Réponse incomplète de Google. Relancer la connexion.',
  'admin.oauthStateMismatch':
    'Le jeton anti-CSRF ne correspond pas. Relancer la connexion depuis cette page.',
  'admin.oauthError': 'La connexion a échoué. Consulter les journaux du serveur.',

  /* ------------------------------------------------------- Administration: albums */

  'adminAlbums.title': 'Albums',
  'adminAlbums.description':
    'Un album = un dossier indexé d’un stockage. Sa couverture se choisit sur la photo, depuis l’album.',
  'adminAlbums.resyncAll': 'Tout resynchroniser',
  'adminAlbums.noStorage': 'Aucun stockage connecté.',
  'adminAlbums.noStorageYet':
    'Aucun stockage. Un album est un dossier de l’un d’eux : commencer par en connecter un.',
  'adminAlbums.noStorageLink': 'Aller aux stockages',
  'adminAlbums.new': '+ Ajouter un album',
  'adminAlbums.none': 'Aucun album. En créer un à partir d’un dossier du Drive.',
  'adminAlbums.syncStarted': (albums: string) => `Synchronisation lancée : ${albums}`,
  'adminAlbums.nothingToSync': 'Aucun album à synchroniser.',
  'adminAlbums.syncFailed': 'Synchronisation impossible.',
  'adminAlbums.coverCleared': (title: string) =>
    `L’album « ${title} » reprend sa photo la plus récente comme couverture.`,
  'adminAlbums.updateFailed': 'Mise à jour impossible.',
  'adminAlbums.deleted': (title: string) => `Album « ${title} » supprimé.`,
  'adminAlbums.deleteFailed': 'Suppression impossible.',
  'adminAlbums.itemCount': (count: number) => `${count.toLocaleString('fr-FR')} éléments`,
  'adminAlbums.recursive': 'sous-dossiers inclus',
  'adminAlbums.syncedAgo': (relative: string) => `synchronisé ${relative}`,
  'adminAlbums.assignedTo': (accounts: string) => `Attribué à ${accounts}`,
  'adminAlbums.assignedToNobody': 'Attribué à aucun compte nommément',
  'adminAlbums.statusNever': 'jamais synchronisé',
  'adminAlbums.statusRunning': 'synchronisation en cours',
  'adminAlbums.statusOk': 'à jour',
  'adminAlbums.statusError': 'en échec',
  'adminAlbums.resync': 'Resynchroniser',
  'adminAlbums.resyncAlbum': (title: string) => `Resynchroniser l’album ${title}`,
  'adminAlbums.automaticCover': 'Couverture automatique',
  'adminAlbums.automaticCoverHint':
    'Une photo a été choisie comme couverture. Rendre à l’album sa photo la plus récente.',
  'adminAlbums.automaticCoverLabel': (title: string) =>
    `Rendre automatique la couverture de l’album ${title}`,
  'adminAlbums.edit': 'Modifier',
  'adminAlbums.editAlbum': (title: string) => `Modifier l’album ${title}`,
  'adminAlbums.delete': 'Supprimer',
  'adminAlbums.deleteAlbum': (title: string) => `Supprimer l’album ${title}`,
  'adminAlbums.confirmTitle': (title: string) => `Supprimer l’album « ${title} » ?`,
  'adminAlbums.confirmButton': 'Supprimer l’album',
  'adminAlbums.confirmMedia': (count: number) =>
    `Les ${count.toLocaleString('fr-FR')} médias indexés disparaissent de la visionneuse, et l’album disparaît pour les comptes qui y accédaient.`,
  'adminAlbums.confirmKeeps': (folder: string) =>
    `Rien n’est supprimé sur le stockage : les fichiers restent dans « ${folder} ». Recréer l’album sur le même dossier le réindexera.`,
  'adminAlbums.confirmKeepsAll':
    'Rien n’est supprimé sur le stockage : les fichiers restent où ils sont. Recréer l’album sur le même stockage le réindexera.',

  'albumForm.titleField': 'Titre',
  'albumForm.id': 'Identifiant',
  'albumForm.idFixed': 'L’identifiant ne change pas : c’est l’adresse de l’album.',
  'albumForm.idHint': 'Apparaît dans l’URL de l’album. Proposé à partir du titre.',
  'albumForm.description': 'Description (facultative)',
  'albumForm.folder': 'Dossier Google Drive',
  'albumForm.addStorage': 'Ajouter un autre stockage',
  'albumForm.singleStorage': (label: string) => `Lu depuis ${label}, le seul stockage déclaré.`,
  'albumForm.container': 'Dossier dans le stockage',
  'albumForm.containerHint':
    'Chemin relatif à la racine que ce stockage déclare. Laisser vide pour tout lire.',
  'albumForm.containerPlaceholder': 'vacances/2026',
  'albumForm.storage': 'Stockage',
  'albumForm.storageHint': 'Où vivent les fichiers de cet album.',
  'albumForm.storageEditHint':
    'En changer vide l’index de l’album et le réindexe : le même chemin ailleurs, ce sont d’autres fichiers.',
  'albumForm.folderExtracted': 'Identifiant retenu :',
  'albumForm.folderHint':
    'Identifiant du dossier Google Drive (situé après /folders/ dans l’URL) ou URL complète.',
  'albumForm.recursive': 'Inclure les sous-dossiers',
  'albumForm.recursiveHint':
    'Décocher pour n’indexer que les fichiers placés directement dans le dossier.',
  'albumForm.byDay': 'Ouvrir la grille groupée par jour',
  'albumForm.byDayHint':
    'Le bon découpage pour un voyage. Les notes de jour n’apparaissent que par jour. Un visiteur peut toujours revenir en arrière.',
  'albumForm.newestFirst': 'Ouvrir l’album les plus récentes d’abord',
  'albumForm.newestFirstHint': 'Afficher les photos les plus récentes en haut de l’album.',
  'albumForm.create': 'Créer l’album',
  'albumForm.created': (title: string) =>
    `Album « ${title} » créé. La synchronisation va le remplir.`,
  'albumForm.saved': (title: string) => `Album « ${title} » enregistré.`,

  /* ----------------------------------------------------- Administration: accounts */

  'adminUsers.title': 'Utilisateurs',
  'adminUsers.description': 'Qui peut se connecter, et à quels albums.',
  'adminUsers.new': '+ Ajouter un utilisateur',
  'adminUsers.loading': 'Chargement des comptes',
  'adminUsers.loadFailed': 'Impossible de charger les comptes.',
  'adminUsers.none': 'Aucun compte. En créer un pour que quelqu’un puisse se connecter.',
  'adminUsers.administrator': 'administrateur',
  'adminUsers.you': '(ce compte)',
  'adminUsers.edit': 'Modifier',
  'adminUsers.editAccount': (username: string) => `Modifier le compte ${username}`,
  'adminUsers.delete': 'Supprimer',
  'adminUsers.deleteAccount': (username: string) => `Supprimer le compte ${username}`,
  'adminUsers.cannotDeleteSelf': 'Impossible de supprimer le compte en cours d’utilisation.',
  'adminUsers.deleted': (username: string) => `Compte « ${username} » supprimé.`,
  'adminUsers.deleteFailed': 'Suppression impossible.',
  'adminUsers.confirmTitle': (username: string) => `Supprimer le compte « ${username} » ?`,
  'adminUsers.confirmButton': (username: string) => `Supprimer ${username}`,
  'adminUsers.confirmSignIn': 'Ce compte ne pourra plus se connecter.',
  'adminUsers.confirmMedia': 'Les albums et les médias indexés ne sont pas touchés.',

  'adminUsers.stateInvited': 'invité',
  'adminUsers.stateInvitedDetail': (email: string, until: string) =>
    `Invitation envoyée à ${email}, valable jusqu’au ${until}.`,
  'adminUsers.stateNoWayIn': 'aucun accès',
  'adminUsers.stateNoWayInDetail':
    'L’invitation a expiré sans être ouverte. Ce compte n’a ni mot de passe ni adresse : le réinviter, ou le supprimer.',
  'adminUsers.pendingInvitation': (email: string, until: string) =>
    `Une invitation à devenir une personne est aussi en cours, envoyée à ${email} jusqu’au ${until}.`,

  'adminUsers.invite': 'Inviter par email',
  'adminUsers.inviteAccount': (username: string) => `Inviter le compte ${username} par email`,
  'adminUsers.resend': 'Renvoyer',
  'adminUsers.resendAccount': (username: string) => `Renvoyer l’invitation du compte ${username}`,
  'adminUsers.resent': (username: string) =>
    `Un nouveau code part vers l’adresse invitée pour « ${username} ».`,
  'adminUsers.inviteFailed': 'L’invitation n’a pas pu être envoyée.',
  'adminUsers.invited': (username: string, email: string) =>
    `Compte « ${username} » invité à ${email}.`,
  'adminUsers.inviteTitle': (username: string) =>
    `Inviter « ${username} » à devenir une personne ?`,
  'adminUsers.inviteButton': 'Envoyer l’invitation',
  'adminUsers.inviting': 'Envoi…',
  'adminUsers.inviteAddress': 'Adresse à inviter',
  'adminUsers.inviteExplain':
    'La personne qui lit cette adresse reçoit un code et dispose de sept jours pour le saisir. Tant qu’elle ne l’a pas fait, rien ne change pour ce compte.',
  'adminUsers.inviteConverts': (username: string) =>
    `Dès qu’elle le saisit, « ${username} » devient cette personne : ses sessions se ferment sur tous les appareils, ses écrans appairés sont désappairés, et son mot de passe cesse de fonctionner. Toute autre personne qui se connectait avec ce mot de passe perd l’accès.`,
  'adminUsers.inviteRevives':
    'Ce compte n’a aujourd’hui aucun mot de passe : réessayer ne fait rien perdre.',

  'adminUsers.inviteMember': 'Inviter un membre',
  'adminUsers.inviteMemberTitle': 'Inviter un membre dans la galerie',
  'adminUsers.inviteMemberExplain':
    'La personne invitée recevra une invitation pour accéder à ses albums sans mot de passe.',
  'adminUsers.memberEmail': 'Adresse email',
  'adminUsers.memberEmailPlaceholder': 'nom@exemple.fr',
  'adminUsers.memberDisplayName': 'Prénom ou nom affiché (optionnel)',
  'adminUsers.memberDisplayNamePlaceholder': 'ex. Mamie Suzy',
  'adminUsers.sendMemberInvite': 'Inviter',
  'adminUsers.memberInvited': (email: string) => `Invitation envoyée par email à ${email}.`,
  'adminUsers.offlineModalTitle': 'Lien d’invitation généré',
  'adminUsers.offlineModalExplain':
    'Aucun serveur d’envoi d’email n’est configuré. Copiez le lien d’invitation ci-dessous et transmettez-le directement.',
  'adminUsers.copyInviteLink': 'Copier le lien',
  'adminUsers.inviteLinkCopied': 'Lien d’invitation copié dans le presse-papiers.',
  'adminUsers.selectAll': 'Tout sélectionner',
  'adminUsers.clearAll': 'Tout désélectionner',

  'invitePage.validating': 'Validation de votre invitation…',
  'invitePage.welcomeTitle': 'Bienvenue dans la galerie !',
  'invitePage.welcomeSubtitle':
    'Votre invitation a été acceptée. Vous pouvez choisir comment votre nom apparaîtra sous les photos.',
  'invitePage.promptDisplayName': 'Quel nom souhaitez-vous afficher sous vos commentaires ?',
  'invitePage.displayNamePlaceholder': 'Votre prénom ou surnom',
  'invitePage.continueToGallery': 'Accéder à la galerie',
  'invitePage.skipAndContinue': 'Continuer',
  'invitePage.invalidOrExpired': 'Ce lien d’invitation est invalide ou a expiré.',
  'invitePage.requestNew': 'Veuillez demander un nouveau lien à l’administrateur.',
  'invitePage.goToLogin': 'Se connecter',

  'userForm.username': 'Identifiant',
  'userForm.usernameFixed':
    'L’identifiant ne change pas ; supprimer et recréer le compte si nécessaire.',
  'userForm.usernameHint': 'Lettres, chiffres, point, tiret ou tiret bas.',
  'userForm.password': 'Mot de passe',
  'userForm.newPassword': 'Nouveau mot de passe',
  'userForm.passwordKeep': 'Laisser vide pour conserver le mot de passe actuel.',
  'userForm.passwordHint': (min: number) => `${min} caractères minimum.`,
  'userForm.admin': 'Administrateur — gérer la galerie, les albums et les utilisateurs',
  'userForm.adminSelf':
    'Impossible de retirer son propre rôle : cette page a besoin d’un administrateur.',
  'userForm.adminHint':
    'Donne accès à cette page. L’accès aux albums reste celui choisi ci-dessous.',
  'userForm.create': 'Créer le compte',
  'userForm.created': (username: string) => `Compte « ${username} » créé.`,
  'userForm.saved': (username: string) => `Compte « ${username} » enregistré.`,

  'userForm.howLegend': 'Comment on entre dans ce compte',
  'userForm.byPassword': 'Avec un mot de passe',
  'userForm.byPasswordHint':
    'Une clé que plusieurs personnes peuvent partager. Personne n’a besoin d’une adresse email.',
  'userForm.byEmail': 'Avec une invitation envoyée par email',
  'userForm.byEmailHint':
    'Le compte devient la personne qui l’accepte : elle se connecte avec un code envoyé à cette adresse, et ses commentaires sont signés de son nom.',
  'userForm.byEmailNoMail':
    'Cette galerie n’a pas de serveur mail : elle ne peut pas envoyer d’invitation. En configurer un dans les réglages d’abord.',
  'userForm.email': 'Adresse email',
  'userForm.emailHint':
    'L’invitation part à cette adresse et reste valable sept jours. Aucun mot de passe n’est défini : le code est la façon d’entrer dans ce compte.',
  'userForm.locale': 'Langue de l’invitation',
  'userForm.localeHint':
    'Le message est écrit dans cette langue, et la galerie s’ouvre dedans à la première connexion.',
  'userForm.invite': 'Envoyer l’invitation',
  'userForm.invited': (username: string, email: string) =>
    `Compte « ${username} » créé et invité à ${email}.`,

  'access.legend': 'Albums accessibles',
  'access.every': 'Tous les albums',
  'access.everyHint': 'Y compris ceux créés plus tard. Enregistré sous la forme du joker',
  'access.selection': 'Une sélection d’albums',
  'access.selectionHint':
    'Uniquement les albums cochés. Un album créé plus tard devra être attribué à la main.',
  'access.noAlbum':
    'Aucun album n’existe encore. En créer un dans la rubrique Albums, ou accorder le joker.',
  'access.albumDetail': (id: string, count: number) =>
    `${id} · ${count.toLocaleString('fr-FR')} éléments`,
  'access.orphan': 'album inconnu — décocher pour le retirer',
  'access.allTicked':
    'Tous les albums actuels sont cochés, ce qui n’équivaut pas à « Tous les albums » : les prochains ne seront pas attribués automatiquement.',
  'access.everyPresentAndFuture': 'Tous les albums, présents et à venir',
  'access.none': 'Aucun album',
  'access.andOthers': (named: string, rest: number) =>
    `${named} et ${rest} autre${rest > 1 ? 's' : ''}`,

  /* -------------------------------------------------- Administration: form errors */

  'validate.username': 'Saisir un identifiant.',
  'validate.usernameLength': (max: number) =>
    `Un identifiant ne peut pas dépasser ${max} caractères.`,
  'validate.identifierPattern':
    'Lettres, chiffres, point, tiret ou tiret bas, en commençant par une lettre ou un chiffre.',
  'validate.albumId': 'Saisir un identifiant.',
  'validate.password': 'Saisir un mot de passe.',
  'validate.passwordLength': (min: number) =>
    `Un mot de passe doit faire au moins ${min} caractères.`,
  'validate.title': 'Saisir un titre.',
  'validate.displayName': 'Saisir un nom affiché.',
  'validate.displayNameLength': (max: number) => `Un nom ne peut pas dépasser ${max} caractères.`,
  'validate.email': 'Saisir une adresse email.',
  'validate.emailLength': (max: number) => `Une adresse ne peut pas dépasser ${max} caractères.`,
  'validate.emailPattern': 'Une adresse ressemble à prenom@exemple.org.',
  'validate.folder': 'Indiquer le dossier Drive.',
  'validate.folderPattern':
    'Coller l’URL du dossier Drive ou son identifiant — le segment après /folders/.',
  'validate.containerPattern': 'Un chemin relatif à la racine du stockage, sans segment parent.',
  'validate.storageLabel': 'Donner un nom à ce stockage.',
  'validate.storagePath': 'Un dossier situé dans la racine, sans segment parent.',
  'validate.storageAbsolutePath':
    'Retirer la barre oblique initiale : ceci nomme un dossier situé dans celui indiqué en dessous, pas un chemin de la machine.',
  'validate.storageEndpoint': 'Indiquer l’adresse du service, commençant par https://.',
  'validate.storageBucket': 'Indiquer le nom du bucket.',
  'validate.storageAccessKey': 'Indiquer la clé d’accès.',
  'validate.storageSecretKey': 'Indiquer la clé secrète.',
  'validate.storageUrl': 'Indiquer l’adresse WebDAV, commençant par https://.',
  'validate.storageUsername':
    'Indiquer le nom d’utilisateur avec lequel cette instance se connecte.',
  'validate.storagePassword': 'Indiquer le mot de passe d’application.',
  'validate.interval': 'Indiquer un nombre entier de minutes (0 pour désactiver).',
  'validate.cacheSize': 'Indiquer une taille en gigaoctets.',
  'validate.cacheSizePositive': 'La taille du cache doit être supérieure à 0.',
  'validate.instanceName': 'Donner un nom à cette galerie.',
  'validate.instanceNameLength': (max: number) => `Un nom ne dépasse pas ${max} caractères.`,
  'validate.color': 'Donner une couleur écrite sous la forme #rrggbb.',

  /* ---------------------------------------------------- Administration: moderation */

  'moderation.title': 'Commentaires',
  'moderation.description':
    'Les commentaires masqués disparaissent de la galerie pour tout le monde, leur auteur compris.',
  'moderation.all': 'Tous',
  'moderation.visible': 'Visibles',
  'moderation.hidden': 'Masqués',
  'moderation.searchPlaceholder': 'Rechercher un mot, un nom, une adresse',
  'moderation.searchLabel': 'Rechercher dans les commentaires',
  'moderation.filterByAlbum': 'Filtrer par album',
  'moderation.everyAlbum': 'Tous les albums',
  'moderation.loading': 'Chargement des commentaires',
  'moderation.loadFailed': 'Les commentaires n’ont pas pu être chargés.',
  'moderation.noMatch': (query: string) => `Aucun commentaire ne correspond à « ${query} ».`,
  'moderation.noneInAlbum': 'Aucun commentaire dans cet album.',
  'moderation.noneHidden': 'Aucun commentaire masqué.',
  'moderation.noneVisible': 'Aucun commentaire visible.',
  'moderation.none': 'Aucun commentaire pour l’instant.',
  'moderation.previous': '‹ Précédent',
  'moderation.next': 'Suivant ›',
  'moderation.range': (first: number, last: number, total: number) =>
    `${first}–${last} sur ${total}`,
  'moderation.removedPhoto': 'photo retirée de l’index',
  'moderation.moderateAll': (email: string) => `Modérer tous les messages de ${email}`,
  'moderation.inReply': 'en réponse',
  'moderation.via': (account: string) => `via ${account}`,
  'moderation.hiddenBadge': 'masqué',
  'moderation.hiddenBy': (username: string) => `masqué par ${username}`,
  'moderation.hide': 'Masquer',
  'moderation.makeVisible': 'Rendre visible',
  'moderation.hiddenNotice': 'Commentaire masqué.',
  'moderation.visibleNotice': 'Commentaire de nouveau visible.',
  'moderation.failed': 'La modération a échoué.',
  'moderation.bulkRestoreTitle': (email: string) =>
    `Rendre de nouveau visibles tous les messages de ${email} ?`,
  'moderation.bulkHideTitle': (email: string) => `Masquer tous les messages de ${email} ?`,
  'moderation.bulkRestoreButton': 'Tout restaurer',
  'moderation.bulkHideButton': 'Tout masquer',
  'moderation.bulkScope': 'Cette action porte sur',
  'moderation.bulkScopeStrong': 'tous les albums',
  'moderation.bulkScopeEnd': ', pas seulement celui-ci ni seulement la page affichée.',
  'moderation.bulkRestoreHint': 'Leurs messages redeviennent lisibles par tout le monde.',
  'moderation.bulkHideHint': 'Réversible : l’onglet « Masqués » restaure tout en une fois.',
  'moderation.bulkDone': (count: number, restored: boolean) =>
    `${count} message${count > 1 ? 's' : ''} ${restored ? 'restauré' : 'masqué'}${count > 1 ? 's' : ''}.`,
  'moderation.bulkFailed': 'La modération en masse a échoué.',

  /* ------------------------------------------------------ Administration: stockage */

  'storage.title': 'Stockages',
  'storage.description': 'Où vivent les albums. Une instance peut en lire plusieurs.',
  'storage.loadFailed': 'Impossible de charger les connexions de stockage.',
  'storage.add': '+ Ajouter un stockage',
  'storage.create': 'Ajouter',
  'storage.created': (label: string) => `Stockage « ${label} » ajouté.`,
  'storage.label': 'Nom',
  'storage.kind': 'Type',
  'storage.kindHint': 'Ce à quoi cette connexion parle. Il ne peut plus changer ensuite.',
  'storage.kindFixed':
    'Une connexion garde son type et son identifiant : chaque album qui la lit pointe ici.',
  'storage.path': 'Dossier',
  'storage.pathHint': (root: string) =>
    `Un dossier situé dans ${root}, nommé relativement à lui. Laisser vide pour le lire en entier.`,
  'storage.pathNoRoot':
    'STORAGE_LOCAL_ROOT n’est pas renseigné sur ce serveur : aucun dossier ne peut encore ' +
    'être lu. Le renseigner, monter le dossier en lecture seule, puis redémarrer.',
  'storage.kindDrive': 'Google Drive',
  'storage.kindLocal': 'Dossier local',
  'storage.kindS3': 'Bucket compatible S3',
  'storage.kindWebdav': 'Serveur WebDAV',
  'storage.endpoint': 'Point d’accès',
  'storage.endpointHint':
    'L’adresse du service, pas celle du bucket : https://s3.eu-west-3.amazonaws.com, ou l’adresse de votre propre serveur.',
  'storage.region': 'Région',
  'storage.regionHint':
    'Amazon exige la région du bucket. Un service auto-hébergé l’ignore, mais les deux bouts doivent tout de même s’accorder — laisser vide pour us-east-1.',
  'storage.bucket': 'Bucket',
  'storage.prefix': 'Préfixe',
  'storage.prefixHint':
    'Facultatif. Restreint cette connexion à un dossier du bucket ; chaque album nomme ensuite un chemin à l’intérieur.',
  'storage.pathStyle': 'Adresser le bucket par chemin',
  'storage.pathStyleHint':
    'Lit bucket.example.com par défaut. MinIO, et tout bucket dont le nom n’est pas un libellé de domaine valide, ont besoin de ceci à la place.',
  'storage.accessKeyId': 'Clé d’accès',
  'storage.secretAccessKey': 'Clé secrète',
  'storage.secretAccessKeyHint':
    'Stockée chiffrée et jamais réaffichée. Une clé en lecture seule suffit : rien ici n’écrit jamais dans le bucket.',
  'storage.webdavUrl': 'Adresse WebDAV',
  'storage.webdavUrlHint':
    'Le point d’accès, pas la page où l’on parcourt les fichiers. Nextcloud et ownCloud publient le leur sous la forme https://cloud.exemple.fr/remote.php/dav/files/<utilisateur>.',
  'storage.webdavRoot': 'Dossier',
  'storage.webdavRootHint':
    'Facultatif. Un dossier sous cette adresse, dans lequel lisent tous les albums de ce stockage.',
  'storage.webdavUsername': 'Nom d’utilisateur',
  'storage.webdavPassword': 'Mot de passe d’application',
  'storage.webdavPasswordHint':
    'À créer dans les réglages de sécurité du compte. Il ne donne accès qu’aux fichiers, et le révoquer ne coûte rien.',
  'storage.albumCount': (count: number) =>
    count === 0
      ? 'Aucun album ne le lit pour l’instant.'
      : `${count} album${count > 1 ? 's' : ''} le lisent.`,
  'storage.serviceAccountHint':
    'Aucun consentement à donner, aucun jeton à renouveler. Chaque dossier d’album doit être partagé en lecture seule avec cette adresse depuis Google Drive — sinon il reste invisible et sa synchronisation ne trouve rien.',
  'storage.notConfigured':
    'GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET ne sont pas définis dans le fichier',
  'storage.notConfiguredEnd': '.',
  'storage.revoked': 'Autorisation révoquée',
  'storage.revokedFor': (account: string) => `pour ${account}`,
  'storage.revokedHint':
    'L’accès a été retiré côté Google, ou le jeton a expiré. Les albums restent consultables tant que les vignettes sont en cache. Reconnecter pour relancer la synchronisation.',
  'storage.connected': 'Connecté',
  'storage.notConnected': 'Non connecté. Rien ne peut en être indexé ni servi.',
  'storage.connect': 'Connecter Google Drive',
  'storage.reconnect': 'Reconnecter Google Drive',
  'storage.connectFailed': 'La connexion a échoué.',
  'storage.disconnect': 'Déconnecter',
  'storage.disconnected': (label: string) => `« ${label} » est déconnecté.`,
  'storage.disconnectFailed': 'Impossible de déconnecter ce stockage.',
  'storage.test': 'Tester',
  'storage.testing': 'Test en cours…',
  'storage.testOk': (account: string) => `Connexion réussie — ${account}.`,
  'storage.testFailed': 'Ce stockage n’a pas répondu.',
  'storage.edit': 'Modifier',
  'storage.editOne': (label: string) => `Modifier le stockage ${label}`,
  'storage.saved': (label: string) => `Stockage « ${label} » enregistré.`,
  'storage.secretKept': 'Laisser vide pour conserver les identifiants déjà enregistrés.',
  'storage.delete': 'Supprimer',
  'storage.deleteOne': (label: string) => `Supprimer le stockage ${label}`,
  'storage.deleted': (label: string) => `Stockage « ${label} » supprimé.`,
  'storage.deleteFailed': 'Impossible de supprimer ce stockage.',
  'storage.confirmTitle': (label: string) => `Supprimer « ${label} » ?`,
  'storage.confirmButton': 'Supprimer',
  'storage.confirmNothingDeleted':
    'Rien n’est supprimé sur le stockage lui-même : c’est la façon dont cette galerie l’atteint qui disparaît. Un album qui le lit encore doit d’abord être déplacé ou supprimé.',
  'storage.confirmInUse': (count: number) =>
    count > 1
      ? `${count} albums lisent encore ce stockage. Les déplacer vers un autre, ou les supprimer d’abord — ils pointeraient sinon dans le vide.`
      : 'Un album lit encore ce stockage. Le déplacer vers un autre, ou le supprimer d’abord — il pointerait sinon dans le vide.',
  'storage.confirmMoveThem': 'Aller aux albums',

  /* ----------------------------------------------------- Administration: settings */

  'settings.title': 'Réglages',
  'settings.description': 'À quelle fréquence il synchronise, et combien de disque il occupe.',
  'settings.loading': 'Chargement des réglages',
  'settings.loadFailed': 'Impossible de charger les réglages.',
  'settings.interval': 'Intervalle de synchronisation (minutes)',
  'settings.intervalHint':
    '0 désactive la synchronisation automatique ; la resynchronisation manuelle reste disponible.',
  'settings.cache': 'Taille maximale du cache (Go)',
  'settings.cacheHint':
    'Vignettes et rendus. Au-delà, les entrées les plus anciennes sont évincées.',
  'settings.videoCache': 'Taille maximale des vidéos préparées (Go)',
  'settings.videoCacheHint':
    'Un budget à part, distinct des vignettes : une vidéo coûte des minutes de processeur, une vignette quelques secondes. Compter environ 95 Mo par minute de vidéo en 1080p.',
  'settings.moderationEmail': 'Adresse prévenue des nouveaux commentaires',
  'settings.moderationEmailHint':
    'Reçoit un email à chaque commentaire publié. Vide : aucune alerte de modération.',
  'settings.moderationEmailNoMail':
    'Aucun serveur SMTP configuré : renseignée, cette adresse ne recevra rien — et personne ne peut commenter tant que les codes de vérification ne peuvent pas être envoyés.',
  'settings.onStartup': 'Synchroniser au démarrage du serveur',
  'settings.onStartupHint':
    'Utile après un redémarrage ; à éviter si le démarrage doit être immédiat.',
  'settings.prewarm': 'Préparer les photos à l’avance',
  'settings.prewarmHint':
    'Effectue le rendu des photos en arrière-plan, une à une, de la plus récente à la plus ancienne : la première ouverture passe de quelques secondes à instantanée. À décocher si la bande passante du serveur est facturée.',
  'settings.transcode': 'Préparer les vidéos que le navigateur ne sait pas lire',
  'settings.transcodeHint':
    'Convertit les vidéos HEVC en arrière-plan, une à une et en basse priorité : compter environ une minute de processeur par minute de vidéo. Sans cela, elles restent seulement téléchargeables.',
  'settings.saved': 'Réglages enregistrés.',

  /* ------------------------------------------------ Administration : identité */

  'brand.title': 'Identité',
  'brand.description':
    'Ce qu’un visiteur voit avant tout le reste : le nom, la couleur et la marque.',
  'brand.name': 'Nom de la galerie',
  'brand.nameHint':
    'Dans l’onglet du navigateur, sur l’écran de connexion et sous l’icône une fois installée. Court de préférence : un téléphone tronque au-delà d’une douzaine de caractères.',
  'brand.color': 'Couleur principale',
  'brand.colorHint':
    'Les boutons, la rubrique choisie, le contour de focus et le point de la marque. Tout le reste en découle.',
  'brand.preview': 'Aperçu',
  'brand.previewHover': 'Une ligne survolée',
  'brand.logo': 'Logo',
  'brand.logoHint':
    'PNG, JPEG, WebP ou SVG, jusqu’à 512 ko. Il est converti en PNG à l’arrivée, puis remplace la marque partout : icône d’onglet, écran de connexion, barre du haut, écran d’accueil et courriels.',
  'brand.logoChoose': 'Choisir une image',
  'brand.logoReplace': 'Remplacer',
  'brand.logoReset': 'Revenir à la marque d’origine',
  'brand.logoCustom': 'Cette galerie utilise son propre logo.',
  'brand.logoBuiltIn': 'Cette galerie utilise la marque d’origine, avec la couleur ci-dessus.',
  'brand.logoTooLarge': (kb: number) =>
    `Cette image dépasse ${kb} ko. La réduire avant de l’envoyer.`,
  'brand.logoSaved': 'Logo remplacé.',
  'brand.logoRemoved': 'Retour à la marque d’origine.',
  'brand.saved': 'Identité enregistrée.',

  /* -------------------------------------------------- Administration: maintenance */

  'maintenance.title': 'Maintenance',
  'maintenance.cache': (used: string, max: string) => `Cache : ${used} sur ${max}`,
  'maintenance.entries': (count: number) => `${count.toLocaleString('fr-FR')} vignettes générées`,
  'maintenance.clear': 'Vider le cache',
  'maintenance.cleared': 'Cache vidé. Les vignettes seront régénérées à la demande.',
  'maintenance.clearFailed': 'Impossible de vider le cache.',

  /* ----------------------------------------------------- What runs this gallery */

  'version.title': 'Version',
  'version.poweredBy': (version: string) => `Propulsé par Lukarn ${version}`,
  'version.changelog': 'Journal des modifications',
  'version.update': (version: string) => `Passer en ${version}`,

  /* ------------------------------------------------------ Administration: visits */

  'visits.title': 'Visites',
  'visits.loading': 'Chargement des visites',
  'visits.loadFailed': 'Impossible de charger les visites.',
  'visits.window': 'Fenêtre de mesure',
  'visits.days': (days: number) => `${days} j`,
  'visits.lastDays': (days: number) => `Les ${days} derniers jours`,
  'visits.who': 'Qui',
  'visits.whoDescription': (since: string) => `Les identifiants vus depuis le ${since}.`,
  'visits.nobody': 'Personne ne s’est connecté sur cette période.',
  'visits.whichAlbums': 'Quels albums',
  'visits.whichAlbumsDescription':
    'Un visiteur est une session : deux navigateurs derrière le même identifiant en font deux.',
  'visits.noAlbum': 'Aucun album n’a été ouvert sur cette période.',
  'visits.never': 'jamais',
  'visits.deleted': 'supprimé',
  'visits.administrator': 'administrateur',
  'visits.mobile': 'mobile',
  'visits.tablet': 'tablette',
  'visits.computer': 'ordinateur',
  'visits.television': 'télévision',
  'visits.unitDays': (count: number) => (count > 1 ? 'jours' : 'jour'),
  'visits.unitDevices': (count: number) => (count > 1 ? 'appareils' : 'appareil'),
  'visits.unitAlbums': (count: number) => (count > 1 ? 'albums' : 'album'),
  'visits.unitVisits': (count: number) => (count > 1 ? 'visites' : 'visite'),
  'visits.unitPhotos': (count: number) => (count > 1 ? 'photos' : 'photo'),
  'visits.unitVisitors': (count: number) => (count > 1 ? 'visiteurs' : 'visiteur'),
  'visits.unitKeys': (count: number) => (count > 1 ? 'identifiants' : 'identifiant'),

  /* ---------------------------------------------------------- Confirmation */

  'confirm.deleting': 'Suppression…',

  /* ------------------------------------------------------ Browser diagnostics */

  'diagnostic.title': 'Diagnostic du navigateur',
  'diagnostic.unknown': 'inconnue',
  'diagnostic.yes': 'OUI',
  'diagnostic.no': 'NON',
  'diagnostic.viewport': 'Viewport CSS',
  'diagnostic.screen': 'Écran',
  'diagnostic.insets': 'Encoches h/d/b/g',
  'diagnostic.finePointer': 'Pointeur fin',
  'diagnostic.hover': 'Survol disponible',
  'diagnostic.answerYes': 'oui',
  'diagnostic.answerNo': 'non',
  'diagnostic.layer': '@layer — plus nécessaire, aplati à la compilation',
  'diagnostic.measured': (property: string) => `${property} appliqué (mesuré)`,

  /* --------------------------------------------------- Wave 4: Favorites, RBAC & Shares */

  'favorites.filter': 'Favoris',
  'favorites.filterTooltip': 'Afficher uniquement les favoris',
  'favorites.filterActive': 'Favoris uniquement — Tout afficher',
  'favorites.filterInactive': 'Afficher uniquement les favoris',
  'favorites.add': 'Ajouter aux favoris',
  'favorites.remove': 'Retirer des favoris',
  'favorites.empty': 'Aucune photo favorite dans cette vue pour l’instant.',
  'favorites.emptyHint': 'Marquer des photos en favori dans la grille ou la visionneuse.',
  'favorites.showAll': 'Afficher toutes les photos',

  'notifications.title': 'Notifications par email',
  'notifications.tooltip': 'Notifications par email',
  'notifications.sendingTo': (email: string) => `Notifications envoyées à ${email}`,
  'notifications.verifyToSubscribe': 'Vérifier une adresse email pour s’abonner',
  'notifications.verifyHint':
    'Vérifier une adresse email pour recevoir des notifications lors de l’ajout de photos ou de commentaires.',
  'notifications.newPhotos': 'Nouvelles photos ajoutées',
  'notifications.newPhotosHint': 'Recevoir un email lors de l’ajout de nouvelles photos.',
  'notifications.newComments': 'Nouveaux commentaires et réponses',
  'notifications.newCommentsHint':
    'Recevoir un email lors d’un nouveau commentaire ou d’une réponse.',
  'notifications.saved': 'Préférences de notification mises à jour.',
  'notifications.identifyPrompt':
    'Vérifier une adresse email pour s’abonner aux nouvelles photos et aux commentaires.',
  'notifications.subscribe': 'S’abonner aux nouveautés',

  'prefs.notifyPhotos': 'Nouvelles photos ajoutées',
  'prefs.notifyPhotosHint': 'Recevoir un email lors de l’ajout de photos aux albums suivis.',
  'prefs.notifyComments': 'Nouveaux commentaires et réponses',
  'prefs.notifyCommentsHint': 'Recevoir un email lorsqu’un commentaire ou une réponse est publié.',

  'album.actions': 'Actions de l’album',
  'album.selectPhotos': 'Sélectionner des photos',
  'album.chooseCover': 'Choisir la photo de couverture',
  'album.resetCover': 'Rétablir la couverture automatique',

  'viewer.favorite': 'Favori (s)',
  'viewer.unfavorite': 'Retirer des favoris (s)',
  'viewer.addToShare': 'Ajouter à un partage existant',
  'viewer.editCaption': 'Modifier la description',

  'comments.commentingAs': (name: string) => `Commenter en tant que ${name}`,
  'comments.readOnlyRole': 'Ce compte n’a pas la permission de publier des commentaires.',

  'share.lockedTitle': 'S’identifier pour accéder à ce partage',
  'share.lockedSubtitle':
    'Le propriétaire de cette galerie demande de vérifier une adresse email avant de consulter ces photos.',
  'share.lockedHint':
    'Le propriétaire de cette galerie demande de vérifier une adresse email avant de consulter ces photos.',
  'share.lockedHaveAccount': 'Déjà un compte ?',
  'share.lockedHasAccount': 'Déjà un compte ?',
  'share.lockedSignIn': 'Se connecter',

  'shares.addNew': '+ Nouveau partage',
  'shares.createTab': 'Créer un lien',
  'shares.modeCreateNew': 'Créer un nouveau lien',
  'shares.modeAddToExisting': 'Ajouter à un partage existant',
  'shares.targetShare': 'Lien de partage existant',
  'shares.addToShare': 'Ajouter au partage',
  'shares.addedToShare': 'Ajouté au lien de partage.',
  'shares.allowComments': 'Autoriser les commentaires',
  'shares.allowCommentsHint':
    'Les visiteurs disposant de ce lien peuvent lire et écrire des commentaires.',
  'shares.requireIdentity': 'Identification par email requise',
  'shares.requireIdentityHint':
    'Les visiteurs doivent vérifier leur adresse email avant d’accéder aux photos.',
  'shares.preview': 'Aperçu',
  'shares.pause': 'Suspendre',
  'shares.paused': 'En pause',
  'shares.reactivate': 'Réactiver',
  'shares.includedAlbums': 'Albums inclus',
  'shares.addAlbum': '+ Ajouter un album',
  'shares.individualPhotos': 'Photos individuelles',
  'shares.addPhotos': '+ Ajouter des photos',
  'shares.removeAlbum': (title?: string) =>
    title ? `Retirer l’album ${title} du partage` : 'Retirer l’album du partage',
  'shares.removePhoto': 'Retirer la photo du partage',
  'shares.summaryStats': (albums: number, photos: number, visits: number, subscribers: number) =>
    `${albums} album${albums > 1 ? 's' : ''} · ${photos} photo${photos > 1 ? 's' : ''} · ${visits} visite${visits > 1 ? 's' : ''} · ${subscribers} abonné${subscribers > 1 ? 's' : ''}`,
  'shares.filterFavoritesOnly': 'Favoris uniquement',

  'adminUsers.addUser': '+ Ajouter un utilisateur',
  'adminUsers.editUserTitle': (username: string) => `Modifier ${username}`,
  'adminUsers.createUserTitle': 'Ajouter un utilisateur',
  'adminUsers.displayName': 'Nom affiché',
  'adminUsers.displayNamePlaceholder': 'ex. Marie Dupont',
  'adminUsers.rolesLegend': 'Rôles et permissions',
  'adminUsers.roleAdmin': 'Admin',
  'adminUsers.roleViewer': 'Lecteur',
  'adminUsers.roleVisitor': 'Visiteur',
  'adminUsers.roleCommenter': 'Commentateur',
  'adminUsers.roleAdminHint': 'Administration complète et gestion de la bibliothèque.',
  'adminUsers.roleViewerHint': 'Peut parcourir les albums et partages attribués.',
  'adminUsers.roleCommenterHint': 'Peut publier des commentaires et marquer des favoris.',
  'adminUsers.colUser': 'Utilisateur',
  'adminUsers.colRoles': 'Rôles',
  'adminUsers.colCredentials': 'Accès',
  'adminUsers.colScope': 'Périmètre',
  'adminUsers.colNotifications': 'Notifications',
  'adminUsers.colActions': 'Actions',
  'adminUsers.credPassword': 'Mot de passe',
  'adminUsers.credEmail': 'Code email',
  'adminUsers.credBoth': 'Mot de passe + Email',
  'adminUsers.credInvited': 'Invité',
  'adminUsers.credNone': 'Aucun accès',
  'adminUsers.notifyPhotos': 'Photos',
  'adminUsers.notifyComments': 'Commentaires',
  'adminUsers.notifyPhotosLabel': 'Photos',
  'adminUsers.notifyCommentsLabel': 'Comm.',
  'adminUsers.sharesScope': (count: number) => `${count} partage${count > 1 ? 's' : ''}`,
  'adminUsers.sendInviteCheckbox': 'Envoyer un email d’invitation maintenant',
  'adminUsers.sendInviteHint': 'Envoie un lien de connexion valable 7 jours à cette adresse.',
  'adminUsers.shareAccessLegend': 'Liens de partage accessibles',
  'adminUsers.shareAccessHint':
    'Partages optionnels également visibles dans la galerie de ce compte.',
};
